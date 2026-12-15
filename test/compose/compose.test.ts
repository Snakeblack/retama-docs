import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { withoutZeros } from '../../src/compose/adr.ts';
import { compose, sourceSections } from '../../src/compose/compose.ts';
import { DOCUMENTS, type DocumentDefinition, FUNCTIONAL } from '../../src/compose/documents.ts';
import type { Block, ContentV1, Mark, Run, Section } from '../../src/contract/v1.ts';
import type { VersionsV1 } from '../../src/versions/v1.ts';
import type { VersionsV2 } from '../../src/versions/v2.ts';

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

describe('composición del PSA', () => {
  const psa = { psa: { version: 1, date: '2026-12-10' } };
  const psaRequired = {
    'psa.applications': section('Componentes'),
    'psa.technology': section('Tecnologías'),
  };

  function composePsa(sections: Record<string, Section>) {
    const composed = compose(content(sections), versions(psa), names);
    assert.ok(composed.ok, composed.ok ? '' : composed.problems.join('\n'));
    const [document] = composed.value;
    assert.ok(document);
    return document;
  }

  test('toma sus nueve secciones, en su orden y con sus títulos, y nada de los otros documentos', () => {
    const document = composePsa({
      ...required,
      glossary: section('Glosario de la fuente'),
      'psa.technology': section('Stack'),
      'adr.0001': section('0001. Monolito'),
      'maintenance.system': section('Sistema'),
      'psa.collaboration': section('Flujos'),
      'psa.integrations': section('Externos'),
      'psa.infrastructure': section('Nube'),
      'psa.data': section('Datos'),
      'psa.applications': section('Componentes'),
      'psa.business': section('Negocio'),
    });
    assert.deepEqual(
      document.sections.map(({ id, title }) => [id, title]),
      [
        ['psa.business', 'Arquitectura de negocio'],
        ['psa.applications', 'Aplicaciones y componentes'],
        ['psa.data', 'Arquitectura de datos'],
        ['psa.infrastructure', 'Infraestructura'],
        ['psa.integrations', 'Integraciones'],
        ['psa.collaboration', 'Cómo colaboran las piezas'],
        ['psa.technology', 'Tecnologías, patrones y estándares'],
        ['adr', 'Decisiones de arquitectura'],
        ['glossary', 'Glosario'],
      ],
    );
  });

  test('sin las opcionales ni ADR, solo lleva las aplicaciones y las tecnologías', () => {
    const document = composePsa(psaRequired);
    assert.deepEqual(
      document.sections.map((composed) => composed.id),
      ['psa.applications', 'psa.technology'],
    );
  });

  test('lleva el título, el resumen y la posición del PSA', () => {
    const document = composePsa(psaRequired);
    assert.deepEqual(
      { key: document.key, title: document.title, summary: document.summary, position: document.position },
      {
        key: 'psa',
        title: 'Planificación técnica (PSA)',
        summary: 'La planificación técnica inicial: arquitectura, diagramas y tecnologías',
        position: 2,
      },
    );
  });

  test('sin las aplicaciones o las tecnologías no compone ningún documento', () => {
    const composed = compose(
      content({ ...required, 'psa.business': section('Negocio'), 'adr.0001': section('0001. Monolito') }),
      versions({ 'documento-funcional': { version: 1, date: '2026-12-02' }, ...psa }),
      names,
    );
    assert.deepEqual(composed, {
      ok: false,
      problems: [
        'contenido.json: /sections: falta la sección psa.applications, obligatoria en psa',
        'contenido.json: /sections: falta la sección psa.technology, obligatoria en psa',
      ],
    });
  });

  test('toma cada ADR en orden de número, también los sustituidos, y ninguna otra sección', () => {
    const document = composePsa({
      ...psaRequired,
      'adr.0010': section('0010. Décimo'),
      'adr.0002': section('0002. Segundo', 'Status: superseded by 0010'),
      'adr.12': section('Sin cuatro cifras'),
      'adr-0003': section('Con guion'),
      'adrs.0004': section('Otro prefijo'),
      'adr.0005.notes': section('Notas'),
      adr: section('El grupo'),
    });
    const group = document.sections.find((composed) => composed.id === 'adr');
    assert.ok(group?.decisions);
    assert.deepEqual(group.blocks, []);
    assert.deepEqual(
      group.decisions.map(({ id, title }) => [id, title]),
      [
        ['adr.0002', 'ADR 2. Segundo'],
        ['adr.0010', 'ADR 10. Décimo'],
      ],
    );
  });

  test('el funcional y los demás documentos no llevan ADR', () => {
    const composed = compose(content({ ...required, 'adr.0001': section('0001. Monolito') }), versions(), names);
    assert.ok(composed.ok);
    assert.equal(
      composed.value.flatMap((document) => document.sections).some((composed) => composed.decisions),
      false,
    );
  });
});

describe('los ADR en el PSA', () => {
  function text(value: string, marks?: Mark[]): Run {
    return marks ? { text: value, marks } : { text: value };
  }

  function items(...entries: Run[][]): Block {
    return { type: 'list', ordered: false, items: entries.map((content) => ({ content })) };
  }

  function subsection(title: string, ...blocks: Block[]): Block {
    return { type: 'subsection', title, blocks };
  }

  // Un ADR con la forma que exporta ospec.
  const exported: Section = {
    title: '0003. Avisos por correo, como dice el ADR 0001',
    blocks: [
      items(
        [text('Status: superseded by 0009')],
        [text('Date: 2026-12-05')],
        [text('Evidence: '), text('src/avisos.ts:12', ['code'])],
        [text('Amends: 0001, 0002')],
        [text('Owner: Ana')],
      ),
      subsection('Context and drivers', paragraph('El ADR 0002 avisaba por SMS (ADRs 0001 y 0002).')),
      subsection('Options considered', paragraph('Correo o SMS.')),
      subsection('Decision', paragraph('Correo.')),
      subsection('Consequences', items([text('Más fácil: sin coste por aviso.')])),
      subsection(
        'Fitness function',
        paragraph('Una prueba lo comprueba.'),
        items([text('Check: '), text('pnpm test:adr 0002', ['code'])]),
      ),
      subsection('Review trigger', paragraph('Los avisos fallan.')),
      subsection('Notas del ADR 0004', items([text('Status: accepted')]), subsection('Decision', paragraph('Nada.'))),
      { type: 'code', text: 'ADR 0002' },
    ],
  };

  function composeAdr(sections: Record<string, Section>) {
    const composed = compose(
      content({ 'psa.applications': section('A'), 'psa.technology': section('T'), ...sections }),
      versions({ psa: { version: 1, date: '2026-12-10' } }),
      names,
    );
    assert.ok(composed.ok, composed.ok ? '' : composed.problems.join('\n'));
    const decisions = composed.value[0]?.sections.find((composed) => composed.id === 'adr')?.decisions;
    assert.ok(decisions);
    return decisions;
  }

  test('traduce la forma fija de ospec, sin ceros en los números, y deja como llega lo que no reconoce', () => {
    const [adr] = composeAdr({ 'adr.0003': exported });
    assert.deepEqual(adr, {
      id: 'adr.0003',
      title: 'ADR 3. Avisos por correo, como dice el ADR 1',
      blocks: [
        items(
          [text('Estado: sustituido por el ADR 9')],
          [text('Fecha: 5 de diciembre de 2026')],
          [text('Evidencias: '), text('src/avisos.ts:12', ['code'])],
          [text('Modifica: ADR 1 y 2')],
          [text('Owner: Ana')],
        ),
        subsection('Contexto y motivos', paragraph('El ADR 2 avisaba por SMS (ADRs 1 y 2).')),
        subsection('Opciones consideradas', paragraph('Correo o SMS.')),
        subsection('Decisión', paragraph('Correo.')),
        subsection('Consecuencias', items([text('Más fácil: sin coste por aviso.')])),
        subsection(
          'Cómo se comprueba',
          paragraph('Una prueba lo comprueba.'),
          items([text('Comprobación: '), text('pnpm test:adr 0002', ['code'])]),
        ),
        subsection('Cuándo se revisa', paragraph('Los avisos fallan.')),
        subsection('Notas del ADR 4', items([text('Status: accepted')]), subsection('Decision', paragraph('Nada.'))),
        { type: 'code', text: 'ADR 0002' },
      ],
    });
  });

  test('un estado aceptado, una fecha que no existe y un título sin número', () => {
    const [adr] = composeAdr({
      'adr.0007': {
        title: 'Sin número',
        blocks: [items([text('Status: Accepted')], [text('Date: 2026-02-30')], [text('Amends: la 0001')])],
      },
    });
    assert.deepEqual(adr, {
      id: 'adr.0007',
      title: 'ADR 7. Sin número',
      blocks: [items([text('Estado: aceptado')], [text('Fecha: 2026-02-30')], [text('Modifica: la 0001')])],
    });
  });

  test('las menciones de un ADR solo pierden los ceros con sus cuatro cifras', () => {
    assert.equal(withoutZeros('ADR 0005, ADR 0003, 0007 y 0011, ADR 0001 o 0002.'), 'ADR 5, ADR 3, 7 y 11, ADR 1 o 2.');
    assert.equal(
      withoutZeros('ADR 12, ADR-0005, adr.0005, el año 2026 y la ADR 0005'),
      'ADR 12, ADR-0005, adr.0005, el año 2026 y la ADR 5',
    );
    assert.equal(withoutZeros('ADR 00012, ADRs 0001 y 00020, ADR 10001'), 'ADR 00012, ADRs 1 y 00020, ADR 10001');
  });

  test('una subsección con el nombre de una propiedad de Object conserva su título', () => {
    const odd = [subsection('constructor', paragraph('a')), subsection('__proto__', paragraph('b'))];
    const [adr] = composeAdr({ 'adr.0008': { title: '0008. Nombres raros', blocks: odd } });
    assert.deepEqual(adr, { id: 'adr.0008', title: 'ADR 8. Nombres raros', blocks: odd });
  });

  test('no cambia el número de bloques, elementos ni tramos, para que los fallos señalen su sitio', () => {
    const [adr] = composeAdr({ 'adr.0003': exported });
    const shape = (blocks: Block[]): unknown =>
      blocks.map((block) => {
        if (block.type === 'subsection') return shape(block.blocks);
        if (block.type === 'list') return block.items.map((item) => item.content.length);
        if (block.type === 'paragraph') return block.content.length;
        return block.type;
      });
    assert.deepEqual(shape(adr?.blocks ?? []), shape(exported.blocks));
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
        'versiones.json: /documents/documento-desconocido: retama-docs no conoce este documento (conoce documento-funcional, psa, casos-de-uso, guia-de-usuario, datos-y-tratamiento, guia-de-mantenimiento): quítalo o actualiza retama-docs',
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

describe('documentos a medida', () => {
  const report = { title: 'Informe de SEO', summary: 'Cómo encuentran la web los buscadores', position: 7 };

  function custom(documents: VersionsV2['documents']): VersionsV2 {
    return { contract: 2, project: 'Portal de pedidos', type: 'seo-analytics', documents };
  }

  test('toma solo sus secciones custom.<key>.*, en el orden del contenido y con el título de la fuente', () => {
    const composed = compose(
      content({
        ...required,
        'custom.informe-seo.resultados': section('Resultados del trimestre'),
        'custom.informe-seo': section('Sin sección propia'),
        'custom.informe-seo-local.resumen': section('De otro documento'),
        'maintenance.access': section('Cuentas y accesos'),
        'adr.0001': section('0001. Una decisión'),
        'custom.informe-seo.metodo': section('Cómo se mide'),
      }),
      custom({ 'informe-seo': { version: 1, date: '2026-12-15', custom: report } }),
      names,
    );
    assert.ok(composed.ok, composed.ok ? '' : composed.problems.join('\n'));
    const [document] = composed.value;
    assert.ok(document);
    assert.deepEqual(
      { key: document.key, title: document.title, summary: document.summary, position: document.position },
      { key: 'informe-seo', ...report },
    );
    assert.equal(document.custom, true);
    assert.deepEqual(
      document.sections.map(({ id, title }) => [id, title]),
      [
        ['custom.informe-seo.resultados', 'Resultados del trimestre'],
        ['custom.informe-seo.metodo', 'Cómo se mide'],
      ],
    );
    assert.deepEqual(
      sourceSections(document).map(({ id, title }) => [id, title]),
      [
        ['custom.informe-seo.resultados', 'Resultados del trimestre'],
        ['custom.informe-seo.metodo', 'Cómo se mide'],
      ],
    );
  });

  test('va después de los de retama-docs, en el orden del fichero', () => {
    const composed = compose(
      content({
        ...required,
        'custom.informe-b.uno': section('Uno'),
        'custom.informe-a.uno': section('Uno'),
      }),
      custom({
        'informe-b': { version: 1, date: '2026-12-15', custom: { ...report, position: 9 } },
        'documento-funcional': { version: 1, date: '2026-12-15' },
        'informe-a': { version: 1, date: '2026-12-15', custom: { ...report, position: 8 } },
      }),
      names,
    );
    assert.ok(composed.ok, composed.ok ? '' : composed.problems.join('\n'));
    assert.deepEqual(
      composed.value.map((document) => document.key),
      ['documento-funcional', 'informe-b', 'informe-a'],
    );
  });

  test('sin ninguna sección no compone ningún documento', () => {
    const composed = compose(
      content({ ...required, 'custom.informe-seo': section('Sin sección propia') }),
      custom({
        'documento-funcional': { version: 1, date: '2026-12-15' },
        'informe-seo': { version: 1, date: '2026-12-15', custom: report },
      }),
      names,
    );
    assert.deepEqual(composed, {
      ok: false,
      problems: [
        'contenido.json: /sections: el documento a medida informe-seo no tiene ninguna sección custom.informe-seo.*: necesita al menos una',
      ],
    });
  });

  test('uno de los seis no lleva custom, y uno que no es de los seis lo necesita', () => {
    const composed = compose(
      content(required),
      custom({
        'documento-funcional': { version: 1, date: '2026-12-15', custom: report },
        'informe-seo': { version: 1, date: '2026-12-15' },
      }),
      names,
    );
    assert.deepEqual(composed, {
      ok: false,
      problems: [
        'versiones.json: /documents/documento-funcional/custom: es un documento de retama-docs, que da su título, su resumen y su posición: quita custom',
        'versiones.json: /documents/informe-seo: retama-docs no conoce este documento (conoce documento-funcional, psa, casos-de-uso, guia-de-usuario, datos-y-tratamiento, guia-de-mantenimiento): quítalo, actualiza retama-docs o, si es a medida, dale custom',
      ],
    });
  });

  test('no repite la posición de uno de los seis, aunque no se declare, ni la de otro a medida', () => {
    const composed = compose(
      content({ 'custom.a.uno': section('Uno'), 'custom.b.uno': section('Uno'), 'custom.c.uno': section('Uno') }),
      custom({
        a: { version: 1, date: '2026-12-15', custom: { ...report, position: 3 } },
        b: { version: 1, date: '2026-12-15', custom: { ...report, position: 0 } },
        c: { version: 1, date: '2026-12-15', custom: { ...report, position: 0 } },
      }),
      names,
    );
    assert.deepEqual(composed, {
      ok: false,
      problems: [
        'versiones.json: /documents/a/custom/position: repite la posición de uno de los documentos de retama-docs',
        'versiones.json: /documents/c/custom/position: repite la posición de b',
      ],
    });
  });

  test('una key con el nombre de una propiedad de Object no se toma por un documento', () => {
    const composed = compose(content(required), custom({ constructor: { version: 1, date: '2026-12-15' } }), names);
    assert.equal(composed.ok, false);
  });
});
