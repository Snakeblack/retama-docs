import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { compose } from '../../src/compose/compose.ts';
import { DOCUMENTS, type DocumentDefinition, FUNCTIONAL } from '../../src/compose/documents.ts';
import type { Block, ContentV1, Section } from '../../src/contract/v1.ts';
import type { VersionsV1 } from '../../src/versions/v1.ts';

const names = { content: 'contenido.json', versions: 'versiones.json' };

function paragraph(text: string): Block {
  return { type: 'paragraph', content: [{ text }] };
}

function section(title: string, text = title): Section {
  return { title, blocks: [paragraph(text)] };
}

function content(sections: Record<string, Section>): ContentV1 {
  return { contract: 1, language: 'es', sections };
}

function versions(documents: VersionsV1['documents'] = { 'documento-funcional': { version: 1, date: '2026-12-02' } }) {
  return { contract: 1, project: 'Portal de pedidos', documents } satisfies VersionsV1;
}

const required = { 'brief.problem': section('Problema'), 'scope.capabilities': section('Capacidades') };

function composeOne(sections: Record<string, Section>) {
  const composed = compose(content(sections), versions(), names);
  assert.ok(composed.ok, composed.ok ? '' : composed.problems.join('\n'));
  const [document] = composed.value;
  assert.ok(document);
  return document;
}

describe('composición del documento funcional', () => {
  test('toma solo las secciones permitidas, en su orden y con los títulos de la composición', () => {
    const document = composeOne({
      glossary: section('Glosario de la fuente'),
      'scope.capabilities': section('Capacidades de la v1'),
      'brief.team': section('Equipo y operación'),
      'brief.problem': section('Problema'),
      'notes.internal': section('Notas internas'),
    });
    assert.deepEqual(
      document.sections.map(({ id, title }) => [id, title]),
      [
        ['brief.problem', 'El problema'],
        ['scope.capabilities', 'Qué hace el sistema'],
        ['glossary', 'Glosario'],
      ],
    );
  });

  test('una sección que no está permitida nunca llega al documento, aunque comparta título con una permitida', () => {
    const document = composeOne({
      ...required,
      'internal.problem': section('El problema', 'Nota interna'),
      'brief.team': section('Problema', 'Nota interna'),
    });
    assert.deepEqual(
      document.sections.map((composed) => composed.id),
      ['brief.problem', 'scope.capabilities'],
    );
    assert.equal(JSON.stringify(document).includes('Nota interna'), false);
  });

  test('cambiar el título de una sección en la fuente no cambia su lugar ni su título en el documento', () => {
    const before = composeOne({ ...required, 'brief.goals': section('Objetivos') });
    const after = composeOne({ ...required, 'brief.goals': section('Zzz, otro título') });
    const placed = (document: typeof before) => document.sections.map(({ id, title }) => [id, title]);
    assert.deepEqual(placed(after), placed(before));
    assert.deepEqual(placed(after)[1], ['brief.goals', 'Objetivos']);
  });

  test('conserva los bloques de la sección tal como llegan', () => {
    const blocks: Block[] = [{ type: 'subsection', title: 'Título de la fuente', blocks: [paragraph('Texto')] }];
    const document = composeOne({ ...required, 'brief.problem': { title: 'Problema', blocks } });
    assert.deepEqual(document.sections[0]?.blocks, blocks);
  });

  test('toma del fichero de versiones el proyecto, la versión, la fecha y los cambios', () => {
    const change = { text: 'Cambia el texto.', kind: 'correction' as const, by: 'retama' as const };
    const composed = compose(
      content(required),
      versions({ 'documento-funcional': { version: 3, date: '2026-12-03', changes: [change] } }),
      names,
    );
    assert.ok(composed.ok);
    const [document] = composed.value;
    assert.deepEqual(
      { ...document, sections: undefined },
      {
        key: 'documento-funcional',
        title: 'Documento funcional',
        summary: 'Qué hace el sistema, para quién y con qué reglas',
        position: 1,
        project: 'Portal de pedidos',
        version: 3,
        date: '2026-12-03',
        changes: [change],
        sections: undefined,
      },
    );
  });

  test('sin el problema o las capacidades no compone el documento', () => {
    const composed = compose(content({ 'brief.goals': section('Objetivos') }), versions(), names);
    assert.deepEqual(composed, {
      ok: false,
      problems: [
        'contenido.json: /sections: falta la sección brief.problem, obligatoria en documento-funcional',
        'contenido.json: /sections: falta la sección scope.capabilities, obligatoria en documento-funcional',
      ],
    });
  });
});

describe('composición de los casos de uso', () => {
  const useCases = { 'casos-de-uso': { version: 1, date: '2026-12-09' } };

  function composeUseCases(sections: Record<string, Section>) {
    const composed = compose(content(sections), versions(useCases), names);
    assert.ok(composed.ok, composed.ok ? '' : composed.problems.join('\n'));
    const [document] = composed.value;
    assert.ok(document);
    return document;
  }

  test('toma los actores, los casos de uso y el glosario, en ese orden, y nada del funcional', () => {
    const document = composeUseCases({
      ...required,
      glossary: section('Glosario de la fuente'),
      'use-cases': section('Casos de uso de la fuente'),
      'scope.journeys': section('Recorridos'),
      'scope.actors': section('Actores de la fuente'),
    });
    assert.deepEqual(
      document.sections.map(({ id, title }) => [id, title]),
      [
        ['scope.actors', 'Actores'],
        ['use-cases', 'Casos de uso'],
        ['glossary', 'Glosario'],
      ],
    );
  });

  test('sin actores ni glosario, solo lleva los casos de uso, con sus bloques tal como llegan', () => {
    const blocks: Block[] = [paragraph('El almacén prepara los pedidos del día.')];
    const document = composeUseCases({ 'use-cases': { title: 'Casos de uso', blocks } });
    assert.deepEqual(document.sections, [{ id: 'use-cases', title: 'Casos de uso', blocks }]);
  });

  test('lleva el título, el resumen y la posición de los casos de uso', () => {
    const document = composeUseCases({ 'use-cases': section('Casos de uso') });
    assert.deepEqual(
      { key: document.key, title: document.title, summary: document.summary, position: document.position },
      { key: 'casos-de-uso', title: 'Casos de uso', summary: 'Cómo usa el sistema cada actor', position: 3 },
    );
  });

  test('sin los casos de uso no compone ningún documento', () => {
    const composed = compose(
      content({ ...required, 'scope.actors': section('Actores') }),
      versions({ 'documento-funcional': { version: 1, date: '2026-12-02' }, ...useCases }),
      names,
    );
    assert.deepEqual(composed, {
      ok: false,
      problems: ['contenido.json: /sections: falta la sección use-cases, obligatoria en casos-de-uso'],
    });
  });

  test('el funcional y los casos de uso comparten los actores y el glosario del mismo contenido', () => {
    const composed = compose(
      content({
        ...required,
        'scope.actors': section('Actores'),
        'use-cases': section('Casos de uso'),
        glossary: section('Glosario'),
      }),
      versions({ ...useCases, 'documento-funcional': { version: 1, date: '2026-12-02' } }),
      names,
    );
    assert.ok(composed.ok, composed.ok ? '' : composed.problems.join('\n'));
    assert.deepEqual(
      composed.value.map((document) => [document.key, document.sections.map((composed) => composed.id)]),
      [
        ['documento-funcional', ['brief.problem', 'scope.actors', 'scope.capabilities', 'glossary']],
        ['casos-de-uso', ['scope.actors', 'use-cases', 'glossary']],
      ],
    );
  });
});

describe('composición de la guía de usuario', () => {
  const guide = { 'guia-de-usuario': { version: 1, date: '2026-12-09' } };
  const guideRequired = {
    'user-guide.start': section('Primeros pasos'),
    'user-guide.tasks': section('Tareas'),
  };

  function composeGuide(sections: Record<string, Section>) {
    const composed = compose(content(sections), versions(guide), names);
    assert.ok(composed.ok, composed.ok ? '' : composed.problems.join('\n'));
    const [document] = composed.value;
    assert.ok(document);
    return document;
  }

  test('toma sus cinco secciones, en su orden y con sus títulos, y nada de los otros documentos', () => {
    const document = composeGuide({
      ...required,
      glossary: section('Glosario de la fuente'),
      'user-guide.help': section('Soporte'),
      'use-cases': section('Casos de uso'),
      'user-guide.problems': section('Si algo falla'),
      'user-guide.tasks': section('Uso diario'),
      'scope.actors': section('Actores'),
      'user-guide.start': section('Empezar'),
    });
    assert.deepEqual(
      document.sections.map(({ id, title }) => [id, title]),
      [
        ['user-guide.start', 'Primeros pasos'],
        ['user-guide.tasks', 'Tareas del día a día'],
        ['user-guide.problems', 'Problemas frecuentes'],
        ['user-guide.help', 'Ayuda'],
        ['glossary', 'Glosario'],
      ],
    );
  });

  test('sin las opcionales, solo lleva los primeros pasos y las tareas', () => {
    const document = composeGuide(guideRequired);
    assert.deepEqual(
      document.sections.map((composed) => composed.id),
      ['user-guide.start', 'user-guide.tasks'],
    );
  });

  test('lleva el título, el resumen y la posición de la guía de usuario', () => {
    const document = composeGuide(guideRequired);
    assert.deepEqual(
      { key: document.key, title: document.title, summary: document.summary, position: document.position },
      {
        key: 'guia-de-usuario',
        title: 'Guía de usuario',
        summary: 'Cómo se maneja el sistema en el día a día',
        position: 4,
      },
    );
  });

  test('sin los primeros pasos o las tareas no compone ningún documento', () => {
    const composed = compose(
      content({ ...required, 'user-guide.problems': section('Problemas') }),
      versions({ 'documento-funcional': { version: 1, date: '2026-12-02' }, ...guide }),
      names,
    );
    assert.deepEqual(composed, {
      ok: false,
      problems: [
        'contenido.json: /sections: falta la sección user-guide.start, obligatoria en guia-de-usuario',
        'contenido.json: /sections: falta la sección user-guide.tasks, obligatoria en guia-de-usuario',
      ],
    });
  });
});

describe('composición del documento de datos', () => {
  const data = { 'datos-y-tratamiento': { version: 1, date: '2026-12-09' } };
  const dataRequired = {
    'data.model': section('Datos'),
    'data.processing': section('Tratamiento'),
  };

  function composeData(sections: Record<string, Section>) {
    const composed = compose(content(sections), versions(data), names);
    assert.ok(composed.ok, composed.ok ? '' : composed.problems.join('\n'));
    const [document] = composed.value;
    assert.ok(document);
    return document;
  }

  test('toma sus cinco secciones, en su orden y con sus títulos, y nada de los otros documentos', () => {
    const document = composeData({
      ...required,
      glossary: section('Glosario de la fuente'),
      'data.rights': section('Tus derechos'),
      'user-guide.start': section('Empezar'),
      'data.storage': section('Alojamiento'),
      'data.processing': section('Usos'),
      'use-cases': section('Casos de uso'),
      'data.model': section('Modelo'),
    });
    assert.deepEqual(
      document.sections.map(({ id, title }) => [id, title]),
      [
        ['data.model', 'Qué datos guarda'],
        ['data.processing', 'Para qué se usan y quién accede'],
        ['data.storage', 'Dónde y cuánto tiempo se guardan'],
        ['data.rights', 'Derechos de las personas'],
        ['glossary', 'Glosario'],
      ],
    );
  });

  test('sin las opcionales, solo lleva los datos y su tratamiento', () => {
    const document = composeData(dataRequired);
    assert.deepEqual(
      document.sections.map((composed) => composed.id),
      ['data.model', 'data.processing'],
    );
  });

  test('lleva el título, el resumen y la posición del documento de datos', () => {
    const document = composeData(dataRequired);
    assert.deepEqual(
      { key: document.key, title: document.title, summary: document.summary, position: document.position },
      {
        key: 'datos-y-tratamiento',
        title: 'Base de datos y tratamiento de datos',
        summary: 'Qué datos guarda el sistema y cómo los trata',
        position: 5,
      },
    );
  });

  test('sin los datos o su tratamiento no compone ningún documento', () => {
    const composed = compose(
      content({ ...required, 'data.storage': section('Alojamiento') }),
      versions({ 'documento-funcional': { version: 1, date: '2026-12-02' }, ...data }),
      names,
    );
    assert.deepEqual(composed, {
      ok: false,
      problems: [
        'contenido.json: /sections: falta la sección data.model, obligatoria en datos-y-tratamiento',
        'contenido.json: /sections: falta la sección data.processing, obligatoria en datos-y-tratamiento',
      ],
    });
  });
});

describe('composición de la guía de mantenimiento', () => {
  const maintenance = { 'guia-de-mantenimiento': { version: 1, date: '2026-12-09' } };
  const maintenanceRequired = {
    'maintenance.system': section('Sistema'),
    'maintenance.operations': section('Tareas'),
  };

  function composeMaintenance(sections: Record<string, Section>) {
    const composed = compose(content(sections), versions(maintenance), names);
    assert.ok(composed.ok, composed.ok ? '' : composed.problems.join('\n'));
    const [document] = composed.value;
    assert.ok(document);
    return document;
  }

  test('toma sus seis secciones, en su orden y con sus títulos, y nada de los otros documentos', () => {
    const document = composeMaintenance({
      ...required,
      glossary: section('Glosario de la fuente'),
      'maintenance.access': section('Accesos'),
      'data.storage': section('Alojamiento'),
      'maintenance.incidents': section('Fallos'),
      'maintenance.operations': section('Operación'),
      'user-guide.problems': section('Problemas'),
      'maintenance.monitoring': section('Avisos'),
      'maintenance.system': section('Arquitectura'),
    });
    assert.deepEqual(
      document.sections.map(({ id, title }) => [id, title]),
      [
        ['maintenance.system', 'Cómo está montado'],
        ['maintenance.operations', 'Tareas habituales'],
        ['maintenance.monitoring', 'Vigilancia y avisos'],
        ['maintenance.incidents', 'Qué hacer si algo falla'],
        ['maintenance.access', 'Cuentas y accesos'],
        ['glossary', 'Glosario'],
      ],
    );
  });

  test('sin las opcionales, solo lleva cómo está montado y las tareas habituales', () => {
    const document = composeMaintenance(maintenanceRequired);
    assert.deepEqual(
      document.sections.map((composed) => composed.id),
      ['maintenance.system', 'maintenance.operations'],
    );
  });

  test('lleva el título, el resumen y la posición de la guía de mantenimiento', () => {
    const document = composeMaintenance(maintenanceRequired);
    assert.deepEqual(
      { key: document.key, title: document.title, summary: document.summary, position: document.position },
      {
        key: 'guia-de-mantenimiento',
        title: 'Guía de mantenimiento',
        summary: 'Lo que necesita saber quien mantenga el sistema',
        position: 6,
      },
    );
  });

  test('sin cómo está montado o sus tareas habituales no compone ningún documento', () => {
    const composed = compose(
      content({ ...required, 'maintenance.incidents': section('Fallos') }),
      versions({ 'documento-funcional': { version: 1, date: '2026-12-02' }, ...maintenance }),
      names,
    );
    assert.deepEqual(composed, {
      ok: false,
      problems: [
        'contenido.json: /sections: falta la sección maintenance.system, obligatoria en guia-de-mantenimiento',
        'contenido.json: /sections: falta la sección maintenance.operations, obligatoria en guia-de-mantenimiento',
      ],
    });
  });
});

describe('documentos que declara el fichero de versiones', () => {
  const other: DocumentDefinition = {
    key: 'informe-a-medida',
    title: 'Informe a medida',
    summary: 'Un documento que solo conoce esta prueba',
    position: 7,
    sections: [{ id: 'report.summary', title: 'Resumen', required: true }],
  };

  test('solo compone los documentos declarados, en el orden de la composición', () => {
    const declared = versions({
      'informe-a-medida': { version: 1, date: '2026-12-02' },
      'documento-funcional': { version: 1, date: '2026-12-02' },
    });
    const all = compose(content({ ...required, 'report.summary': section('Resumen') }), declared, names, [
      FUNCTIONAL,
      other,
    ]);
    assert.ok(all.ok);
    assert.deepEqual(
      all.value.map((document) => document.key),
      ['documento-funcional', 'informe-a-medida'],
    );

    const one = compose(content(required), versions(), names, [FUNCTIONAL, other]);
    assert.ok(one.ok);
    assert.deepEqual(
      one.value.map((document) => document.key),
      ['documento-funcional'],
    );
  });

  test('un documento que retama-docs no conoce detiene la composición de todos', () => {
    const composed = compose(
      content(required),
      versions({
        'documento-funcional': { version: 1, date: '2026-12-02' },
        'documento-desconocido': { version: 1, date: '2026-12-02' },
      }),
      names,
    );
    assert.deepEqual(composed, {
      ok: false,
      problems: [
        'versiones.json: /documents/documento-desconocido: retama-docs no conoce este documento (conoce documento-funcional, casos-de-uso, guia-de-usuario, datos-y-tratamiento, guia-de-mantenimiento): quítalo o actualiza retama-docs',
      ],
    });
  });

  test('las definiciones tienen claves y secciones únicas, y posiciones de la API', () => {
    const keys = DOCUMENTS.map((document) => document.key);
    assert.equal(new Set(keys).size, keys.length);
    for (const document of DOCUMENTS) {
      assert.match(document.key, /^[a-z0-9]+(-[a-z0-9]+)*$/);
      assert.ok(Number.isInteger(document.position) && document.position >= 0 && document.position <= 999);
      const ids = document.sections.map((allowed) => allowed.id);
      assert.equal(new Set(ids).size, ids.length, document.key);
    }
  });
});
