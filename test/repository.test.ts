import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';

const root = join(import.meta.dirname, '..');
const workflowsDir = join(root, '.github', 'workflows');
const examplesDir = join(root, 'examples');
// El commit de retama-docs que cada proyecto escribe al copiar un ejemplo: un fichero no puede llevar el de su commit.
// Son 40 ceros, que no son ningún commit, rama ni tag, así que un sitio sin cambiar falla.
const RETAMA_DOCS_MARKER = '0'.repeat(40);
// biome-ignore lint/suspicious/noTemplateCurlyInString: es una expresión de GitHub Actions, no de JavaScript
const ARTIFACT_DIR = '${{ runner.temp }}/documents';

type Workflow = { name: string; lines: string[] };

function readWorkflows(dir: string): Workflow[] {
  return readdirSync(dir)
    .filter((name) => /\.ya?ml$/.test(name))
    .sort()
    .map((name) => ({ name, lines: readFileSync(join(dir, name), 'utf8').split('\n') }));
}

function indentOf(line: string): number {
  return line.length - line.trimStart().length;
}

function withoutComment(line: string): string {
  return line.replace(/\s+#.*$/, '').trimEnd();
}

// Devuelve las claves que cuelgan de una clave de primer nivel, como los jobs de `jobs:` o los eventos de `on:`, con
// sus líneas.
function childBlocks(lines: string[], key: string): Map<string, string[]> {
  const blocks = new Map<string, string[]>();
  const start = lines.findIndex((line) => withoutComment(line) === `${key}:`);
  if (start === -1) return blocks;
  let current: string[] | undefined;
  for (const line of lines.slice(start + 1)) {
    const content = withoutComment(line);
    if (content.trim() === '' || content.trimStart().startsWith('#')) continue;
    if (indentOf(content) === 0) break;
    const child = /^ {2}([\w-]+):/.exec(content);
    if (child?.[1] !== undefined) {
      current = [];
      blocks.set(child[1], current);
    }
    current?.push(line);
  }
  return blocks;
}

// Devuelve la línea de la que cuelga la de `index`: la anterior con menos sangría, sin contar las vacías ni los
// comentarios.
function parentOf(lines: string[], index: number): string | undefined {
  const indent = indentOf(lines[index] ?? '');
  for (let i = index - 1; i >= 0; i--) {
    const content = withoutComment(lines[i] ?? '');
    if (content.trim() === '' || content.trimStart().startsWith('#')) continue;
    if (indentOf(content) < indent) return content;
  }
  return undefined;
}

// Devuelve las líneas del paso que contiene la de `index`: desde su `- ` hasta el paso siguiente o el final del job.
function stepOf(lines: string[], index: number): string[] {
  const indent = indentOf(lines[index] ?? '');
  let start = index;
  while (start >= 0) {
    const content = withoutComment(lines[start] ?? '');
    if (/^\s*- /.test(content) && indentOf(content) < indent) break;
    start--;
  }
  if (start < 0) return [];
  return stepFrom(lines, start);
}

// Devuelve las líneas del paso que empieza en la línea `- ` de `index`.
function stepFrom(lines: string[], index: number): string[] {
  const indent = indentOf(lines[index] ?? '');
  const step = [lines[index] ?? ''];
  for (const line of lines.slice(index + 1)) {
    const content = withoutComment(line);
    if (content.trim() !== '' && !content.trimStart().startsWith('#') && indentOf(content) <= indent) break;
    step.push(line);
  }
  return step;
}

// Devuelve los pasos de un job, en orden.
function stepsOf(job: string[]): string[][] {
  const start = job.findIndex((line) => /^\s*steps:$/.test(withoutComment(line)));
  if (start === -1) return [];
  const indent = indentOf(job[start] ?? '') + 2;
  return job.flatMap((line, index) =>
    index > start && indentOf(line) === indent && /^\s*- /.test(line) ? [stepFrom(job, index)] : [],
  );
}

// Devuelve los pasos que usan una action, en orden.
function stepsUsing(lines: string[], action: string): string[][] {
  const uses = new RegExp(`^\\s*- uses:\\s*${action}@`);
  return lines.flatMap((line, index) => (uses.test(withoutComment(line)) ? [stepFrom(lines, index)] : []));
}

// Devuelve el valor de la primera clave `key` del paso, sin el comentario.
function stepValue(step: string[], key: string): string | undefined {
  const pattern = new RegExp(`^\\s*(?:- )?${key}:\\s*(.*)$`);
  for (const line of step) {
    const value = pattern.exec(withoutComment(line))?.[1];
    if (value !== undefined) return value;
  }
  return undefined;
}

// Devuelve el texto de cada `run`, con las líneas de su bloque. GitHub sustituye las expresiones en todo el texto,
// también en los comentarios del shell.
function runScripts(lines: string[]): string[] {
  const scripts: string[] = [];
  lines.forEach((line, index) => {
    const match = /^(\s*)(- )?run:(.*)$/.exec(line);
    if (!match) return;
    const keyIndent = (match[1]?.length ?? 0) + (match[2]?.length ?? 0);
    const script = [match[3] ?? ''];
    for (const next of lines.slice(index + 1)) {
      if (next.trim() !== '' && indentOf(next) <= keyIndent) break;
      script.push(next);
    }
    scripts.push(script.join('\n'));
  });
  return scripts;
}

function pinnedActionRefs(lines: string[]): string[] {
  const refs: string[] = [];
  for (const line of lines) {
    const ref = /^\s*(?:-\s+)?uses:\s*(\S+)/.exec(withoutComment(line))?.[1];
    if (ref !== undefined && !ref.startsWith('./')) refs.push(ref);
  }
  return refs;
}

// Devuelve las líneas de los checkouts cuyo paso no lleva `persist-credentials: false`.
function checkoutsWithoutPersistedCredentials(lines: string[]): number[] {
  const missing: number[] = [];
  lines.forEach((line, index) => {
    if (!/uses:\s*actions\/checkout@/.test(withoutComment(line))) return;
    let start = index;
    while (start > 0 && !/^\s*-\s/.test(lines[start] ?? '')) start -= 1;
    const step = indentOf(lines[start] ?? '');
    let end = start + 1;
    while (end < lines.length && (withoutComment(lines[end] ?? '') === '' || indentOf(lines[end] ?? '') > step))
      end += 1;
    const persisted = lines
      .slice(start, end)
      .some((stepLine) => /^\s*persist-credentials:\s*false$/.test(withoutComment(stepLine)));
    if (!persisted) missing.push(index + 1);
  });
  return missing;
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
  const workflows = readWorkflows(workflowsDir);

  test('hay al menos uno', () => {
    assert.ok(workflows.length > 0);
  });

  test('cada action va fijada por el SHA completo de un commit', () => {
    for (const { name, lines } of workflows) {
      for (const ref of pinnedActionRefs(lines)) {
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

  test('persist-credentials se comprueba en el paso de cada checkout', () => {
    const lines = [
      'steps:',
      '  - uses: actions/checkout@abc',
      '    with:',
      '      repository: a/b',
      '  - name: Otro checkout',
      '    uses: actions/checkout@abc # v1',
      '    with:',
      '      # sin credencial',
      '      persist-credentials: false',
      '      persist-credentials: false',
    ];
    assert.deepEqual(checkoutsWithoutPersistedCredentials(lines), [2]);
  });

  test('checkout no deja la credencial en el repositorio clonado', () => {
    for (const { name, lines } of workflows) {
      const missing = checkoutsWithoutPersistedCredentials(lines);
      assert.deepEqual(
        missing,
        [],
        `${name}: el checkout de las líneas ${missing.join(', ')} no lleva persist-credentials: false`,
      );
    }
  });
});

describe('workflows de ejemplo para los proyectos', () => {
  const examples = readWorkflows(examplesDir);
  const linesOf = (name: string): string[] => {
    const example = examples.find((workflow) => workflow.name === name);
    assert.ok(example, `falta examples/${name}`);
    return example.lines;
  };
  const publication = linesOf('documents.yml');
  const check = linesOf('documents-check.yml');
  const jobs = childBlocks(publication, 'jobs');
  const generateJob = jobs.get('generate') ?? [];
  const publishJob = jobs.get('publish') ?? [];

  test('son el que publica y el que comprueba cada PR', () => {
    assert.deepEqual(
      examples.map((example) => example.name),
      ['documents-check.yml', 'documents.yml'],
    );
    assert.deepEqual([...jobs.keys()], ['generate', 'publish']);
  });

  test('cada action va fijada por el SHA completo de un commit', () => {
    for (const { name, lines } of examples) {
      for (const ref of pinnedActionRefs(lines)) {
        assert.match(ref, /^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$/, `${name}: ${ref}`);
      }
    }
  });

  test('fijan ospec por su commit y retama-docs por el commit que escribe el proyecto', () => {
    for (const { name, lines } of examples) {
      const repositories = lines.filter((line) => /^\s*repository:/.test(withoutComment(line)));
      const refs = lines.flatMap((line) => /^\s*ref:\s*(\S+)$/.exec(withoutComment(line))?.[1] ?? []);
      assert.equal(refs.length, repositories.length, `${name}: cada repositorio necesita su ref`);
      for (const ref of refs) assert.match(ref, /^[0-9a-f]{40}$/, name);
      const retamaDocs = repositories.filter((line) => /Snakeblack\/retama-docs$/.test(withoutComment(line)));
      const markers = refs.filter((ref) => ref === RETAMA_DOCS_MARKER);
      assert.equal(markers.length, retamaDocs.length, `${name}: retama-docs va por el commit que escribe el proyecto`);
      // La guía comprueba el commit con la línea que sigue a cada repositorio de retama-docs.
      lines.forEach((line, index) => {
        if (!/^\s*repository:\s*Snakeblack\/retama-docs$/.test(withoutComment(line))) return;
        assert.equal(
          withoutComment(lines[index + 1] ?? '').trim(),
          `ref: ${RETAMA_DOCS_MARKER}`,
          `${name}: ${index + 2}`,
        );
      });
    }
  });

  test('setup-node no activa la caché del gestor de paquetes del proyecto', () => {
    for (const { name, lines } of examples) {
      const steps = stepsUsing(lines, 'actions/setup-node');
      assert.ok(steps.length > 0, name);
      for (const step of steps) assert.equal(stepValue(step, 'package-manager-cache'), 'false', name);
    }
  });

  test('ningún run lleva expresiones de GitHub Actions', () => {
    for (const { name, lines } of examples) {
      const scripts = runScripts(lines);
      assert.ok(scripts.length > 0, name);
      for (const script of scripts) assert.doesNotMatch(script, /\$\{\{/, `${name}: ${script}`);
    }
  });

  test('checkout no deja la credencial en el repositorio clonado', () => {
    for (const { name, lines } of examples) {
      const missing = checkoutsWithoutPersistedCredentials(lines);
      assert.deepEqual(
        missing,
        [],
        `${name}: el checkout de las líneas ${missing.join(', ')} no lleva persist-credentials: false`,
      );
    }
  });

  test('solo piden permiso para leer el contenido', () => {
    for (const { name, lines } of examples) {
      const blocks = permissionBlocks(lines);
      const workflowBlocks = blocks.filter((block) => block.indent === 0);
      assert.deepEqual(
        workflowBlocks.map((block) => block.grants),
        [['contents: read']],
        name,
      );
    }
    assert.equal(permissionBlocks(check).length, 1, 'documents-check.yml no cambia los permisos en un job');
    assert.deepEqual(
      permissionBlocks(publication).filter((block) => block.indent > 0),
      [{ indent: 4, grants: ['contents: read'] }],
    );
    assert.deepEqual(
      permissionBlocks(publishJob).map((block) => block.grants),
      [['contents: read']],
    );
  });

  test('la comprobación de cada PR genera y valida, sin credenciales y sin guardar nada', () => {
    assert.deepEqual([...childBlocks(check, 'on').keys()], ['pull_request']);
    assert.deepEqual(credentialReferences(check), []);
    const text = check.join('\n');
    assert.match(text, /ospec\.js content /);
    assert.match(text, /\.retama-docs\/src\/generate\.ts /);
    assert.doesNotMatch(text, /upload-artifact|publish\.ts|RETAMA_PUBLISHER/);
  });

  test('publica desde la rama de integración y cada ejecución espera en cola a la anterior, sin cancelarla', () => {
    assert.deepEqual([...childBlocks(publication, 'on').keys()], ['push', 'workflow_dispatch']);
    assert.deepEqual(
      [...childBlocks(publication, 'concurrency').values()].flat().map((line) => withoutComment(line).trim()),
      // biome-ignore lint/suspicious/noTemplateCurlyInString: es una expresión de GitHub Actions, no de JavaScript
      ['group: documents-${{ github.ref }}', 'cancel-in-progress: false', 'queue: max'],
    );
    for (const [name, lines] of jobs) {
      assert.ok(
        lines.some((line) => withoutComment(line).trim() === "if: github.ref == 'refs/heads/main'"),
        `${name} solo se ejecuta en la rama de integración`,
      );
    }
  });

  test('el job que genera no recibe la credencial y pasa los PDF en un artefacto de 1 día', () => {
    assert.deepEqual(credentialReferences(generateJob), []);
    const text = generateJob.join('\n');
    assert.match(text, /ospec\.js content /);
    assert.match(text, /\.retama-docs\/src\/generate\.ts /);
    assert.match(text, /uses: actions\/upload-artifact@/);
    assert.deepEqual(
      generateJob.filter((line) => /retention-days:/.test(line)).map((line) => withoutComment(line).trim()),
      ['retention-days: 1'],
    );
  });

  test('el artefacto lleva solo la salida del generador, y publish lo descarga fuera del workspace antes que nada', () => {
    const text = generateJob.join('\n');
    // El contenido exportado se queda fuera de la carpeta que se sube.
    assert.match(text, /ospec\.js content --out "\$RUNNER_TEMP\/content\.json"/);
    assert.match(text, /--out "\$RUNNER_TEMP\/documents"/);
    const uploads = stepsUsing(generateJob, 'actions/upload-artifact');
    assert.equal(uploads.length, 1);
    assert.equal(stepValue(uploads[0] ?? [], 'name'), 'documents');
    assert.equal(stepValue(uploads[0] ?? [], 'path'), ARTIFACT_DIR);
    const [first] = stepsOf(publishJob);
    assert.match(first?.[0] ?? '', /^\s*- uses: actions\/download-artifact@/, 'el primer paso de publish');
    assert.equal(stepValue(first ?? [], 'name'), 'documents');
    assert.equal(stepValue(first ?? [], 'path'), ARTIFACT_DIR);
    assert.match(publishJob.join('\n'), /publish\.ts --artifact "\$RUNNER_TEMP\/documents"/);
  });

  test('publish solo toma del proyecto el fichero de versiones, en el commit que lanzó la ejecución', () => {
    const checkouts = stepsUsing(publishJob, 'actions/checkout');
    const [project, ...others] = checkouts.filter((step) => stepValue(step, 'repository') !== 'Snakeblack/retama-docs');
    assert.deepEqual(others, [], 'solo un checkout es del proyecto');
    assert.equal(checkouts.length, 2);
    // Sin repository ni ref, es el proyecto en el commit de la ejecución. Sin el modo cono, en el que git añade los
    // ficheros de las carpetas que contienen el indicado, solo llega ese fichero.
    for (const field of ['repository', 'ref']) assert.equal(stepValue(project ?? [], field), undefined, field);
    assert.equal(stepValue(project ?? [], 'sparse-checkout'), 'docs/client/versions.json');
    assert.equal(stepValue(project ?? [], 'sparse-checkout-cone-mode'), 'false');
    assert.equal(stepValue(project ?? [], 'path'), '.project');
    const text = publishJob.join('\n');
    assert.match(
      text,
      /publish\.ts --artifact "\$RUNNER_TEMP\/documents" \\\n\s+--versions \.project\/docs\/client\/versions\.json$/m,
    );
    assert.equal(text.match(/\.project\b/g)?.length, 2, 'nada más usa el checkout del proyecto');
  });

  test('solo el paso que publica recibe la credencial, y ese job no ejecuta ospec ni el generador', () => {
    const references = credentialReferences(publication);
    assert.equal(references.length, 1, references.join('; '));
    const index = publication.findIndex((line) => /\bsecrets\b/.test(line));
    assert.equal(
      withoutComment(publication[index] ?? '').trim(),
      // biome-ignore lint/suspicious/noTemplateCurlyInString: es una expresión de GitHub Actions, no de JavaScript
      'RETAMA_PUBLISHER: ${{ secrets.RETAMA_PUBLISHER }}',
    );
    assert.ok(publishJob.includes(publication[index] ?? ''), 'la credencial va en el job que publica');
    // El env de un paso cuelga de un elemento de `steps:`; el de un job o el del workflow, no.
    assert.match(parentOf(publication, index) ?? '', /^ {6}- env:$/);
    // Ese paso es el que ejecuta publish.ts, sin ninguna action.
    const step = stepOf(publication, index);
    assert.match(step.join('\n'), /node \.retama-docs\/src\/publish\.ts --artifact /, step.join('\n'));
    assert.deepEqual(pinnedActionRefs(step), [], 'el paso con la credencial no usa ninguna action');
    const text = publishJob.join('\n');
    assert.match(text, /node \.retama-docs\/src\/publish\.ts --artifact /);
    assert.doesNotMatch(text, /ospec|generate\.ts|upload-artifact/);
  });
});
