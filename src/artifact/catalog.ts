// Los seis documentos que conoce retama-docs, con lo que el área de clientes guarda de cada uno. Lo usan la composición,
// que añade a cada documento sus secciones, y la publicación, que no puede cargar la composición (ADR 0005) y comprueba
// con él lo que recibe.

export interface CatalogEntry {
  /** La `key` del documento en el área de clientes y en el fichero de versiones. No cambia nunca. */
  key: string;
  title: string;
  summary: string;
  /** El orden en el área de clientes, de 0 a 999. */
  position: number;
}

export const CATALOG = {
  functional: {
    key: 'documento-funcional',
    title: 'Documento funcional',
    summary: 'Qué hace el sistema, para quién y con qué reglas',
    position: 1,
  },
  psa: {
    key: 'psa',
    title: 'Planificación técnica (PSA)',
    summary: 'La planificación técnica inicial: arquitectura, diagramas y tecnologías',
    position: 2,
  },
  useCases: {
    key: 'casos-de-uso',
    title: 'Casos de uso',
    summary: 'Cómo usa el sistema cada actor',
    position: 3,
  },
  userGuide: {
    key: 'guia-de-usuario',
    title: 'Guía de usuario',
    summary: 'Cómo se maneja el sistema en el día a día',
    position: 4,
  },
  data: {
    key: 'datos-y-tratamiento',
    title: 'Base de datos y tratamiento de datos',
    summary: 'Qué datos guarda el sistema y cómo los trata',
    position: 5,
  },
  maintenance: {
    key: 'guia-de-mantenimiento',
    title: 'Guía de mantenimiento',
    summary: 'Lo que necesita saber quien mantenga el sistema',
    position: 6,
  },
} as const satisfies Record<string, CatalogEntry>;
