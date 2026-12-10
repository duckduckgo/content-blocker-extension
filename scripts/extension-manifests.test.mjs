import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { EXTENSION_MANIFEST_NAME, appleManifest, crxManifest, manifestForGroups, publishedName } from './extension-manifests.mjs';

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

const files = (built) => (built.content_scripts ?? []).map((entry) => entry.js[0]);
const rulesets = (built) => built.declarative_net_request.rule_resources;

test('the crx has no static content scripts and every ruleset off, so the background switches them', () => {
    const built = crxManifest(source);
    assert.equal('content_scripts' in built, false);
    assert.deepEqual(rulesets(built), [{ id: 'youtube', enabled: false, path: 'rules/youtube.json' }]);
    assert.equal(built.permissions, source.permissions);
});

test('a manifest for a state keeps the content scripts of groups that are on, without their group', () => {
    const built = manifestForGroups(source, { adBlocking: false, allUsers: true });
    assert.deepEqual(files(built), ['scriptlets/main/site-fix.js']);
    assert.deepEqual(built.content_scripts[0], { matches: ['*://*.example.com/*'], js: ['scriptlets/main/site-fix.js'] });
    assert.deepEqual(rulesets(built), [{ id: 'youtube', enabled: false, path: 'rules/youtube.json' }]);
});

test('a script or ruleset in an unknown group never runs', () => {
    const built = manifestForGroups(source, { adBlocking: true, allUsers: true });
    assert.deepEqual(files(built), ['scriptlets/main/ublock-filters.js', 'scriptlets/main/site-fix.js']);
    const noGroup = { ...source, content_scripts: [{ matches: ['<all_urls>'], js: ['a.js'] }] };
    assert.equal('content_scripts' in manifestForGroups(noGroup, { adBlocking: true, allUsers: true }), false);
    const rulesetWithoutGroup = {
        ...source,
        declarative_net_request: { rule_resources: [{ id: 'other', enabled: true, path: 'x.json' }] },
    };
    assert.equal(rulesets(manifestForGroups(rulesetWithoutGroup, { adBlocking: true, allUsers: true }))[0].enabled, false);
});

test('the Apple package runs the ad blocking group, as apps released before groups expect', () => {
    const built = appleManifest(source);
    assert.deepEqual(files(built), ['scriptlets/main/ublock-filters.js']);
    assert.deepEqual(rulesets(built), [{ id: 'youtube', enabled: true, path: 'rules/youtube.json' }]);
});

test('no package manifest built from the real one has a group left in it', () => {
    for (const built of [crxManifest(manifest), appleManifest(manifest)]) {
        assert.equal(JSON.stringify(built).includes('"group"'), false);
    }
});

test('the manifest is published under a name older apps do not load as their manifest', () => {
    assert.equal(publishedName('manifest.json'), EXTENSION_MANIFEST_NAME);
    assert.notEqual(EXTENSION_MANIFEST_NAME, 'manifest.json');
    assert.equal(publishedName('scriptlets/main/admiral-stub.js'), 'scriptlets/main/admiral-stub.js');
});
