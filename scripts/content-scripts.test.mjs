import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

const srcUrl = new URL('../src/', import.meta.url);
const { contentScripts, rulesets } = JSON.parse(readFileSync(new URL('content-scripts.json', srcUrl), 'utf8'));
const manifest = JSON.parse(readFileSync(new URL('manifest.json', srcUrl), 'utf8'));

const groups = ['adBlocking', 'allUsers'];
// Android matches these forms itself, since it has no extension runtime.
const supportedPattern = /^(<all_urls>|\*:\/\/(\*\.)?[a-z0-9-]+(\.[a-z0-9-]+)+\/\*)$/;
const scriptletPath = /^scriptlets\/(main|isolated)\/[a-z0-9-]+\.js$/;
const allowedKeys = ['id', 'group', 'js', 'matches', 'excludeMatches', 'world', 'runAt', 'allFrames'];

test('the manifest has no static content scripts, so every script follows its group', () => {
    assert.equal('content_scripts' in manifest, false);
});

test('every content script has a unique id and a known group', () => {
    const ids = contentScripts.map((script) => script.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const script of contentScripts) {
        assert.ok(groups.includes(script.group), `${script.id}: unknown group ${script.group}`);
        assert.deepEqual(
            Object.keys(script).filter((key) => !allowedKeys.includes(key)),
            [],
            `${script.id}: unexpected keys`,
        );
    }
});

test('every content script injects existing scriptlet files from the folder of its world', () => {
    for (const script of contentScripts) {
        assert.ok(script.js.length > 0, `${script.id}: no files`);
        for (const path of script.js) {
            assert.match(path, scriptletPath, `${script.id}: ${path}`);
            assert.ok(existsSync(new URL(path, srcUrl)), `${script.id}: ${path} is missing`);
            assert.equal(path.split('/')[1], (script.world ?? 'ISOLATED').toLowerCase(), `${script.id}: ${path} is in the wrong world`);
        }
    }
});

test('every match pattern is one Android can match', () => {
    for (const script of contentScripts) {
        assert.ok(script.matches.length > 0, `${script.id}: no matches`);
        for (const pattern of [...script.matches, ...(script.excludeMatches ?? [])]) {
            assert.match(pattern, supportedPattern, `${script.id}: ${pattern}`);
        }
    }
});

test('every ruleset follows a known group and exists in the manifest', () => {
    const declared = manifest.declarative_net_request.rule_resources.map((resource) => resource.id);
    assert.deepEqual(Object.keys(rulesets).sort(), [...declared].sort());
    for (const [id, group] of Object.entries(rulesets)) {
        assert.ok(groups.includes(group), `${id}: unknown group ${group}`);
    }
});
