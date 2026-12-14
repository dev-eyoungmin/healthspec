import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { HEALTH_TYPES } from '@healthspec/schema';

/**
 * The agent skill (skills/healthspec/SKILL.md) teaches coding agents this API, so its examples must compile against
 * it: every ```ts / ```tsx block is typechecked here, and every type id it names must exist. The first example of each
 * README is checked the same way, because it is the one people paste.
 */
const PKG = path.resolve(import.meta.dirname, '..');
const SKILL = path.join(PKG, 'skills/healthspec/SKILL.md');
const source = readFileSync(SKILL, 'utf8');

const blocks = [...source.matchAll(/```(tsx?)\n([\s\S]*?)```/g)].map((m) => ({ ext: m[1]!, code: m[2]! }));

/** First ```ts block of each README, which must stand on its own. */
const readmes = ['README.md', 'README.ko.md', 'libraries/expo-health/README.md'].map((file) => {
  const code = /```ts\n([\s\S]*?)```/.exec(readFileSync(path.join(PKG, '../..', file), 'utf8'))?.[1];
  assert.ok(code, `${file} has no example`);
  return { file, code };
});

test('the skill has examples and frontmatter an agent can load', () => {
  assert.match(source, /^---\nname: healthspec\ndescription: .+\n---\n/);
  assert.ok(blocks.length >= 8, `expected the skill's examples, found ${blocks.length}`);
});

test('every code example in the skill, and the first in each README, typechecks against @healthspec/expo', () => {
  const dir = path.join(PKG, 'test/.skill');
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  try {
    // What the examples leave to the app: its database and AsyncStorage.
    writeFileSync(
      path.join(dir, 'app.d.ts'),
      `declare const db: { deleteAllOf(type: string): Promise<void>; apply(type: string, upserts: unknown[], deletes: string[]): Promise<void> };
declare module '@react-native-async-storage/async-storage' {
  const AsyncStorage: { getItem(key: string): Promise<string | null>; setItem(key: string, value: string): Promise<void>; removeItem(key: string): Promise<void> };
  export default AsyncStorage;
}
`,
    );
    blocks.forEach((b, i) => writeFileSync(path.join(dir, `example${i}.${b.ext}`), `export {};\n${b.code}`));
    readmes.forEach((r) => writeFileSync(path.join(dir, `${r.file.replace(/\W/g, '_')}.ts`), `export {};\n${r.code}`));
    writeFileSync(
      path.join(dir, 'tsconfig.json'),
      JSON.stringify({
        extends: '../../../../tsconfig.base.json',
        compilerOptions: {
          noEmit: true,
          module: 'ESNext',
          moduleResolution: 'Bundler',
          target: 'ES2022',
          jsx: 'react-jsx',
          types: ['react', 'node'],
          paths: { '@healthspec/expo': ['../../src/index.ts'] },
        },
        include: ['*.ts', '*.tsx'],
      }),
    );
    const tsc = path.join(PKG, '../../node_modules/.bin/tsc');
    try {
      execFileSync(tsc, ['-p', dir], { encoding: 'utf8', stdio: 'pipe' });
    } catch (e) {
      const out = (e as { stdout?: string }).stdout ?? String(e);
      assert.fail(`examples do not typecheck:\n${out}`);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('every type id the skill names exists', () => {
  const known = new Set<string>(HEALTH_TYPES);
  const named = [...source.matchAll(/'([a-z][a-z0-9]*(?:_[a-z0-9]+)+|steps|weight|distance)'/g)].map((m) => m[1]!);
  const unknown = named.filter((id) => !known.has(id) && !['not_installed', 'update_required', 'should_request'].includes(id));
  assert.deepEqual(unknown, []);
});
