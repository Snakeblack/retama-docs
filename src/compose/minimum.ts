// El mínimo recomendado de documentos de cada tipo de proyecto (docs/product/functional-scope.md). Si el fichero de
// versiones no declara alguno, la generación lo avisa y sigue: un proyecto puede publicar sus documentos poco a poco.
// Los que el mínimo pide solo en algunos casos, como el de datos en una aplicación de escritorio, no se avisan, porque
// la generación no puede saber si se cumple la condición.
import { CATALOG } from '../artifact/catalog.ts';
import type { ProjectType, Versions } from '../versions/versions.ts';

const { functional, psa, useCases, userGuide, data, maintenance } = CATALOG;

const MINIMUM: Record<ProjectType, { label: string; documents: readonly { key: string }[] }> = {
  'web-app': {
    label: 'una aplicación web o software a medida',
    documents: [functional, psa, useCases, userGuide, data, maintenance],
  },
  'desktop-app': {
    label: 'una aplicación de escritorio',
    documents: [functional, psa, useCases, userGuide, maintenance],
  },
  'landing-cms': { label: 'una landing o web con CMS', documents: [functional, psa, userGuide, data, maintenance] },
  automation: { label: 'una automatización o flujo agéntico', documents: [functional, psa, data, maintenance] },
  'seo-analytics': { label: 'un proyecto de SEO y analítica', documents: [data] },
};

/** Un aviso por cada documento del mínimo recomendado que no declara el fichero de versiones, que se nombra `name`. */
export function minimumWarnings(versions: Versions, name: string): string[] {
  if (versions.contract === 1) return [];
  const { label, documents } = MINIMUM[versions.type];
  return documents
    .filter(({ key }) => !Object.hasOwn(versions.documents, key))
    .map(
      ({ key }) => `${name}: /type: aviso: el mínimo recomendado para ${label} incluye ${key}, que no está declarado`,
    );
}
