// La composición de los documentos del catálogo (ADR 0001): las secciones permitidas de cada uno, en su orden y con el
// título que llevan en el documento. Una sección que no está aquí nunca llega al documento.
import { CATALOG, type CatalogEntry } from '../artifact/catalog.ts';

export interface AllowedSection {
  /** El identificador estable de la sección en el contenido. */
  id: string;
  /** El título en el documento. El de la fuente no se usa. */
  title: string;
  /** Sin ella no hay documento, y la generación se detiene. Si no es obligatoria y falta, se omite. */
  required: boolean;
  /**
   * En vez de una sección, toma cada ADR del contenido (`adr.NNNN`), en orden de número, como dice `adr.ts`. El `id`
   * solo nombra el grupo.
   */
  adrs?: true;
}

export interface DocumentDefinition extends CatalogEntry {
  sections: readonly AllowedSection[];
}

// Los identificadores son las marcas que escribe la foundation de ospec en el brief, el alcance y el glosario.
export const FUNCTIONAL: DocumentDefinition = {
  ...CATALOG.functional,
  sections: [
    { id: 'brief.problem', title: 'El problema', required: true },
    { id: 'brief.users', title: 'Para quién', required: false },
    { id: 'brief.goals', title: 'Objetivos', required: false },
    { id: 'scope.actors', title: 'Actores', required: false },
    { id: 'scope.capabilities', title: 'Qué hace el sistema', required: true },
    { id: 'scope.journeys', title: 'Recorridos', required: false },
    { id: 'scope.exclusions', title: 'Fuera de alcance', required: false },
    { id: 'glossary', title: 'Glosario', required: false },
  ],
};

// Un texto solo para el cliente, en docs/client/ del proyecto, con sus diagramas como figuras ya hechas, y los ADR del
// proyecto, cuya forma fija de ospec se traduce al componerlos.
export const PSA: DocumentDefinition = {
  ...CATALOG.psa,
  sections: [
    { id: 'psa.business', title: 'Arquitectura de negocio', required: false },
    { id: 'psa.applications', title: 'Aplicaciones y componentes', required: true },
    { id: 'psa.data', title: 'Arquitectura de datos', required: false },
    { id: 'psa.infrastructure', title: 'Infraestructura', required: false },
    { id: 'psa.integrations', title: 'Integraciones', required: false },
    { id: 'psa.collaboration', title: 'Cómo colaboran las piezas', required: false },
    { id: 'psa.technology', title: 'Tecnologías, patrones y estándares', required: true },
    { id: 'adr', title: 'Decisiones de arquitectura', required: false, adrs: true },
    { id: 'glossary', title: 'Glosario', required: false },
  ],
};

// Los actores y el glosario son los mismos del funcional. Los casos de uso son un texto solo para el cliente, en
// docs/client/ del proyecto, con una subsección por caso. Esa estructura es la recomendada y no se comprueba.
export const USE_CASES: DocumentDefinition = {
  ...CATALOG.useCases,
  sections: [
    { id: 'scope.actors', title: 'Actores', required: false },
    { id: 'use-cases', title: 'Casos de uso', required: true },
    { id: 'glossary', title: 'Glosario', required: false },
  ],
};

// Un texto solo para el cliente, en docs/client/ del proyecto, con una subsección por tarea. Esa estructura es la
// recomendada y no se comprueba.
export const USER_GUIDE: DocumentDefinition = {
  ...CATALOG.userGuide,
  sections: [
    { id: 'user-guide.start', title: 'Primeros pasos', required: true },
    { id: 'user-guide.tasks', title: 'Tareas del día a día', required: true },
    { id: 'user-guide.problems', title: 'Problemas frecuentes', required: false },
    { id: 'user-guide.help', title: 'Ayuda', required: false },
    { id: 'glossary', title: 'Glosario', required: false },
  ],
};

// Un texto solo para el cliente, en docs/client/ del proyecto, con una tabla por entidad que marca los datos personales.
// Esa estructura es la recomendada y no se comprueba.
export const DATA: DocumentDefinition = {
  ...CATALOG.data,
  sections: [
    { id: 'data.model', title: 'Qué datos guarda', required: true },
    { id: 'data.processing', title: 'Para qué se usan y quién accede', required: true },
    { id: 'data.storage', title: 'Dónde y cuánto tiempo se guardan', required: false },
    { id: 'data.rights', title: 'Derechos de las personas', required: false },
    { id: 'glossary', title: 'Glosario', required: false },
  ],
};

// Un texto solo para el cliente, en docs/client/ del proyecto, con una subsección por tarea. Esa estructura es la
// recomendada y no se comprueba. Las cuentas y los accesos dicen cómo se cambia una credencial, nunca su valor, pero
// retama-docs no filtra el texto.
export const MAINTENANCE: DocumentDefinition = {
  ...CATALOG.maintenance,
  sections: [
    { id: 'maintenance.system', title: 'Cómo está montado', required: true },
    { id: 'maintenance.operations', title: 'Tareas habituales', required: true },
    { id: 'maintenance.monitoring', title: 'Vigilancia y avisos', required: false },
    { id: 'maintenance.incidents', title: 'Qué hacer si algo falla', required: false },
    { id: 'maintenance.access', title: 'Cuentas y accesos', required: false },
    { id: 'glossary', title: 'Glosario', required: false },
  ],
};

export const DOCUMENTS: readonly DocumentDefinition[] = [FUNCTIONAL, PSA, USE_CASES, USER_GUIDE, DATA, MAINTENANCE];
