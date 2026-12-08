import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const script = new URL('./update-scriptlets-config.mjs', import.meta.url).pathname;
const zx = new URL('../node_modules/.bin/zx', import.meta.url).pathname;

const entry = (name) => ({ url: `https://example.com/${name}`, signature: `sig-${name}` });

test('shared entries go to the feature file and Android entries override them in the Android settings', () => {
    const dir = mkdtempSync(join(tmpdir(), 'update-scriptlets-config-'));
    const file = (name, data) => {
        const path = join(dir, name);
        writeFileSync(path, JSON.stringify(data));
        return path;
    };
    const env = {
        ...process.env,
        SCRIPTLETS_METADATA_PATH: file('metadata.json', {
            'scriptlets/main/ublock-filters.js': entry('shared-main'),
            'rules/youtube.json': entry('rules'),
        }),
        ANDROID_SCRIPTLETS_METADATA_PATH: file('android-metadata.json', {
            'scriptlets/main/ublock-filters.js': entry('android-main'),
        }),
        ANDROID_SETTINGS_OUTPUT_PATH: join(dir, 'android-settings.json'),
        PRIVACY_CONFIG_FILE: file('ad-blocking-extension.json', {
            state: 'enabled',
            settings: { version: '2026.1.1', enabledByDefault: false, scriptlets: { 'rules/old.json': entry('old') } },
        }),
        EXTENSION_MANIFEST_PATH: file('manifest.json', { version: '2026.12.8' }),
    };

    execFileSync(zx, [script], { env, stdio: 'pipe' });

    const shared = JSON.parse(readFileSync(env.PRIVACY_CONFIG_FILE, 'utf8')).settings;
    const android = JSON.parse(readFileSync(env.ANDROID_SETTINGS_OUTPUT_PATH, 'utf8'));
    assert.deepEqual(shared, {
        version: '2026.12.8',
        enabledByDefault: false,
        scriptlets: {
            'rules/old.json': entry('old'),
            'scriptlets/main/ublock-filters.js': entry('shared-main'),
            'rules/youtube.json': entry('rules'),
        },
    });
    assert.deepEqual(android, {
        ...shared,
        scriptlets: { ...shared.scriptlets, 'scriptlets/main/ublock-filters.js': entry('android-main') },
    });
});
