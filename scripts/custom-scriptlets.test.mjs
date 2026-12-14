import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { readCustomScriptlets } from './custom-scriptlets.mjs';

test('a missing folder adds nothing', () => {
    assert.equal(readCustomScriptlets(join(tmpdir(), 'no-such-custom-scriptlets')), '');
});

test('only .js files are appended, sorted by name, each after a newline', () => {
    const dir = mkdtempSync(join(tmpdir(), 'custom-scriptlets-'));
    writeFileSync(join(dir, 'b.js'), 'b();\n');
    writeFileSync(join(dir, 'a.js'), 'a();\n');
    writeFileSync(join(dir, 'notes.md'), 'ignored');
    assert.equal(readCustomScriptlets(dir), '\na();\n\nb();\n');
});

test('every custom scriptlet returns early on other hosts', () => {
    // Android injects the whole bundle on YouTube too.
    const root = new URL('../src/custom-scriptlets/', import.meta.url);
    const guard = /^\(\(\) => \{\n {4}if \(!\/[^\n]+\/\.test\(location\.hostname\)\) \{\n {8}return;\n {4}\}/m;
    for (const world of readdirSync(root)) {
        for (const name of readdirSync(new URL(`${world}/`, root)).filter((n) => n.endsWith('.js'))) {
            const source = readFileSync(new URL(`${world}/${name}`, root), 'utf8');
            assert.match(source, guard, `${world}/${name} must start with a location.hostname check`);
        }
    }
});
