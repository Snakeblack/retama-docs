import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { CATALOG } from '../../src/artifact/catalog.ts';
import { minimumWarnings } from '../../src/compose/minimum.ts';
import type { ProjectType, VersionsV2 } from '../../src/versions/v2.ts';

const ALL = Object.values(CATALOG).map((entry) => entry.key);

function typed(type: ProjectType, keys: readonly string[]): VersionsV2 {
  const documents = Object.fromEntries(keys.map((key) => [key, { version: 1, date: '2026-12-15' }]));
  return { contract: 2, project: 'P', type, documents };
}

// Las keys de los documentos de los que avisa, en el orden de los avisos.
function missing(versions: VersionsV2): string[] {
  return minimumWarnings(versions, 'versiones.json').map((warning) => {
    const match = / incluye ([a-z-]+), que no está declarado$/.exec(warning);
    assert.ok(match, warning);
    return match[1] ?? '';
  });
}

describe('mínimo recomendado por tipo de proyecto', () => {
  test('sin ningún documento del mínimo, avisa de cada uno, en el orden del catálogo', () => {
    const expected: Record<ProjectType, string[]> = {
      'web-app': ALL,
      'desktop-app': ['documento-funcional', 'psa', 'casos-de-uso', 'guia-de-usuario', 'guia-de-mantenimiento'],
      'landing-cms': ['documento-funcional', 'psa', 'guia-de-usuario', 'datos-y-tratamiento', 'guia-de-mantenimiento'],
      automation: ['documento-funcional', 'psa', 'datos-y-tratamiento', 'guia-de-mantenimiento'],
      'seo-analytics': ['datos-y-tratamiento'],
    };
    for (const [type, keys] of Object.entries(expected) as [ProjectType, string[]][]) {
      assert.deepEqual(missing(typed(type, ['informe'])), keys, type);
    }
  });

  test('con todos los documentos no avisa de nada', () => {
    for (const type of ['web-app', 'desktop-app', 'landing-cms', 'automation', 'seo-analytics'] as const) {
      assert.deepEqual(minimumWarnings(typed(type, ALL), 'versiones.json'), [], type);
    }
  });

  test('no avisa de los que el mínimo pide solo en algunos casos', () => {
    assert.deepEqual(
      missing(
        typed(
          'desktop-app',
          ALL.filter((key) => key !== 'datos-y-tratamiento'),
        ),
      ),
      [],
    );
    assert.deepEqual(
      missing(
        typed(
          'automation',
          ALL.filter((key) => key !== 'guia-de-usuario'),
        ),
      ),
      [],
    );
  });

  test('el aviso dice el fichero, el tipo y el documento', () => {
    assert.deepEqual(minimumWarnings(typed('seo-analytics', ['psa']), 'versiones.json'), [
      'versiones.json: /type: aviso: el mínimo recomendado para un proyecto de SEO y analítica incluye datos-y-tratamiento, que no está declarado',
    ]);
  });

  test('un fichero de la versión 1 no tiene tipo y no avisa', () => {
    const v1 = { contract: 1 as const, project: 'P', documents: { psa: { version: 1, date: '2026-12-15' } } };
    assert.deepEqual(minimumWarnings(v1, 'versiones.json'), []);
  });
});
