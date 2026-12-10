import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { EXTENSION_MANIFEST_NAME, appleManifest, crxManifest, publishedName } from './extension-manifests.mjs';

const manifest = JSON.parse(readFileSync(new URL('../src/manifest.json', import.meta.url), 'utf8'));

const source = {
    manifest_version: 3,
    permissions: ['scripting'],
    declarative_net_request: { rule_resources: [{ id: 'youtube', group: 'adBlocking', enabled: true, path: 'rules/youtube.json' }] },
    content_scripts: [
        { group: 'adBlocking', matches: ['*://*.youtube.com/*'], js: ['scriptlets/main/ublock-filters.js'] },
        { group: 'allUsers', matches: ['*://*.example.com/*'], js: ['scriptlets/main/site-fix.js'] },
        { group: 'somethingElse', matches: ['<all_urls>'], js: ['scriptlets/main/other.js'] },
    ],
};

const rulesets = (built) => built.declarative_net_request.rule_resources;

test('the crx has no static content scripts and every ruleset off, so the background switches them', () => {
    const built = crxManifest(source);
    assert.equal('content_scripts' in built, false);
    assert.deepEqual(rulesets(built), [{ id: 'youtube', enabled: false, path: 'rules/youtube.json' }]);
    assert.equal(built.permissions, source.permissions);
});

test('the Apple package is the crx with the permission to ask the app for its state', () => {
    const built = appleManifest(source);
    assert.deepEqual(built, { ...crxManifest(source), permissions: ['scripting', 'nativeMessaging'] });
    assert.equal(crxManifest(manifest).permissions.includes('nativeMessaging'), false);
});

test('no package manifest built from the real one has a group left in it', () => {
    for (const built of [crxManifest(manifest), appleManifest(manifest)]) {
        assert.equal(JSON.stringify(built).includes('"group"'), false);
    }
});

test('the manifest is published under a name older apps do not load as their manifest', () => {
    assert.equal(publishedName('src/manifest.json'), EXTENSION_MANIFEST_NAME);
    assert.notEqual(EXTENSION_MANIFEST_NAME, 'manifest.json');
    assert.equal(publishedName('src/scriptlets/main/admiral-stub.js'), 'scriptlets/main/admiral-stub.js');
});

test('the background is published under its path in the package', () => {
    assert.equal(publishedName('background/background.js'), 'background.js');
    assert.equal(publishedName('background/script-groups.js'), 'script-groups.js');
});

test('nothing outside src/ and background/ is published', () => {
    assert.equal(publishedName('scripts/update.mjs'), null);
    assert.equal(publishedName('background/nested/file.js'), null);
    assert.equal(publishedName('manifest.json'), null);
});
