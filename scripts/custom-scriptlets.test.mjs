import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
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
