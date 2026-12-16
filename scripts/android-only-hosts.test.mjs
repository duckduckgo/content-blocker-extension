import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { androidOnlyHosts } from './android-only-hosts.mjs';
import { readCustomScriptlets } from './custom-scriptlets.mjs';

test('the shared bundle has no Android-only hosts or custom scriptlets', () => {
    const root = new URL('../src/scriptlets/', import.meta.url);
    const customRoot = new URL('../src/custom-scriptlets/', import.meta.url);
    for (const world of readdirSync(root)) {
        const custom = readCustomScriptlets(new URL(world, customRoot).pathname).trim();
        for (const name of readdirSync(new URL(`${world}/`, root))) {
            const source = readFileSync(new URL(`${world}/${name}`, root), 'utf8');
            for (const host of androidOnlyHosts) {
                assert.ok(!source.includes(`"${host}"`), `${world}/${name} must not target ${host}`);
            }
            if (custom) {
                assert.ok(!source.includes(custom), `${world}/${name} must not contain the custom scriptlets`);
            }
        }
    }
});
