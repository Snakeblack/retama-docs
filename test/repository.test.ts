import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';

const root = join(import.meta.dirname, '..');
const workflowsDir = join(root, '.github', 'workflows');

type Workflow = { name: string; lines: string[] };

function readWorkflows(): Workflow[] {
  return readdirSync(workflowsDir)
    .filter((name) => /\.ya?ml$/.test(name))
    .map((name) => ({ name, lines: readFileSync(join(workflowsDir, name), 'utf8').split('\n') }));
}

function indentOf(line: string): number {
  return line.length - line.trimStart().length;
}

function withoutComment(line: string): string {
  return line.replace(/\s+#.*$/, '').trimEnd();
}

// Devuelve, para cada clave `permissions:`, su sangría y lo que concede: el valor en línea o las líneas del bloque.
function permissionBlocks(lines: string[]): { indent: number; grants: string[] }[] {
  const blocks: { indent: number; grants: string[] }[] = [];
  lines.forEach((line, index) => {
    const match = /^(\s*)permissions:(.*)$/.exec(withoutComment(line));
    if (!match) return;
    const indent = match[1]?.length ?? 0;
    const inline = match[2]?.trim() ?? '';
    if (inline !== '') {
      blocks.push({ indent, grants: [inline] });
      return;
    }
    const grants: string[] = [];
    for (const next of lines.slice(index + 1)) {
      const content = withoutComment(next);
      if (content.trim() === '') continue;
      if (indentOf(content) <= indent) break;
      grants.push(content.trim());
    }
    blocks.push({ indent, grants });
  });
  return blocks;
}

// Devuelve las líneas que nombran una credencial. GitHub sustituye las expresiones de todo el valor de `run`, también
// las de los comentarios del shell, así que estas no se pasan por withoutComment.
function credentialReferences(lines: string[]): string[] {
  const found: string[] = [];
  lines.forEach((line, index) => {
    for (const pattern of [/\bsecrets\b/, /\bgithub\.token\b/, /\bGITHUB_TOKEN\b/]) {
      if (pattern.test(line)) found.push(`línea ${index + 1}: ${pattern.source}`);
    }
  });
  return found;
}

describe('detección de credenciales en un workflow', () => {
  test('encuentra una credencial en un comentario del shell dentro de run', () => {
    // biome-ignore lint/suspicious/noTemplateCurlyInString: es una expresión de GitHub Actions, no de JavaScript
    const lines = ['      - run: |', '          # echo ${{ secrets.TOKEN }}', '          echo listo'];
    assert.deepEqual(credentialReferences(lines), ['línea 2: \\bsecrets\\b']);
  });

  test('encuentra una credencial detrás de un # dentro de una cadena de run', () => {
    // biome-ignore lint/suspicious/noTemplateCurlyInString: es una expresión de GitHub Actions, no de JavaScript
    const lines = ['      - run: echo "paso #1" ${{ github.token }}'];
    assert.deepEqual(credentialReferences(lines), ['línea 1: \\bgithub\\.token\\b']);
  });

  test('no marca un workflow sin credenciales', () => {
    const lines = ['permissions:', '  contents: read', '      - run: pnpm test # sin nada más'];
    assert.deepEqual(credentialReferences(lines), []);
  });
});

describe('package.json', () => {
  test('no declara paquetes de npm que se instalen al ejecutarse', () => {
    const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as Record<string, unknown>;
    for (const field of [
      'dependencies',
      'optionalDependencies',
      'peerDependencies',
      'bundleDependencies',
      'bundledDependencies',
    ]) {
      assert.equal(manifest[field], undefined, `package.json no puede declarar ${field}`);
    }
  });
});

describe('workflows de GitHub Actions', () => {
  const workflows = readWorkflows();

  test('hay al menos uno', () => {
    assert.ok(workflows.length > 0);
  });

  test('cada action va fijada por el SHA completo de un commit', () => {
    for (const { name, lines } of workflows) {
      for (const line of lines) {
        const match = /^\s*(?:-\s+)?uses:\s*(\S+)/.exec(withoutComment(line));
        const ref = match?.[1];
        if (ref === undefined || ref.startsWith('./')) continue;
        assert.match(ref, /^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$/, `${name}: ${ref}`);
      }
    }
  });

  test('no leen credenciales', () => {
    for (const { name, lines } of workflows) {
      assert.deepEqual(credentialReferences(lines), [], name);
    }
  });

  test('solo piden permiso para leer el contenido', () => {
    for (const { name, lines } of workflows) {
      const blocks = permissionBlocks(lines);
      assert.ok(
        blocks.some((block) => block.indent === 0),
        `${name} tiene que fijar permissions para todo el workflow`,
      );
      for (const block of blocks) {
        assert.deepEqual(block.grants, ['contents: read'], `${name}: permissions concede ${block.grants.join(', ')}`);
      }
    }
  });

  test('checkout no deja la credencial en el repositorio clonado', () => {
    for (const { name, lines } of workflows) {
      const checkouts = lines.filter((line) => /uses:\s*actions\/checkout@/.test(withoutComment(line))).length;
      const withoutPersist = lines.filter((line) =>
        /^\s*persist-credentials:\s*false$/.test(withoutComment(line)),
      ).length;
      assert.equal(withoutPersist, checkouts, `${name}: cada checkout necesita persist-credentials: false`);
    }
  });
});
