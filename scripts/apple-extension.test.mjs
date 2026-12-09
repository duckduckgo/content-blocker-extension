import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { appleManifest } from './apple-extension.mjs';

const manifest = JSON.parse(readFileSync(new URL('../src/manifest.json', import.meta.url), 'utf8'));

test('only the Apple package can ask the app for its state', () => {
    assert.equal(manifest.permissions.includes('nativeMessaging'), false);
    assert.deepEqual(appleManifest(manifest).permissions, [...manifest.permissions, 'nativeMessaging']);
    assert.deepEqual({ ...appleManifest(manifest), permissions: manifest.permissions }, manifest);
});
