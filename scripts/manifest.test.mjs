import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

const srcUrl = new URL('../src/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('manifest.json', srcUrl), 'utf8'));
const contentScripts = manifest.content_scripts;

const groups = ['adBlocking', 'allUsers'];
// Android matches these forms itself, since it has no extension runtime.
const supportedPattern = /^(<all_urls>|\*:\/\/(\*\.)?[a-z0-9-]+(\.[a-z0-9-]+)+\/\*)$/;
const scriptletPath = /^scriptlets\/(main|isolated)\/[a-z0-9-]+\.js$/;
const allowedKeys = ['group', 'js', 'matches', 'exclude_matches', 'world', 'run_at', 'all_frames'];

test('every content script has a known group and its own files', () => {
    const files = contentScripts.map((entry) => entry.js.join(','));
    assert.equal(new Set(files).size, files.length, 'the background uses the files as the script id');
    for (const entry of contentScripts) {
        assert.ok(groups.includes(entry.group), `${entry.js}: unknown group ${entry.group}`);
        assert.deepEqual(
            Object.keys(entry).filter((key) => !allowedKeys.includes(key)),
            [],
            `${entry.js}: unexpected keys`,
        );
    }
});

test('every content script injects existing scriptlet files from the folder of its world', () => {
    for (const entry of contentScripts) {
        assert.ok(entry.js.length > 0, 'an entry has no files');
        for (const path of entry.js) {
            assert.match(path, scriptletPath);
            assert.ok(existsSync(new URL(path, srcUrl)), `${path} is missing`);
            assert.equal(path.split('/')[1], (entry.world ?? 'ISOLATED').toLowerCase(), `${path} is in the wrong world`);
        }
    }
});

test('every match pattern is one Android can match', () => {
    for (const entry of contentScripts) {
        assert.ok(entry.matches.length > 0, `${entry.js}: no matches`);
        for (const pattern of [...entry.matches, ...(entry.exclude_matches ?? [])]) {
            assert.match(pattern, supportedPattern, `${entry.js}: ${pattern}`);
        }
    }
});

test('every ruleset follows a known group', () => {
    for (const resource of manifest.declarative_net_request.rule_resources) {
        assert.ok(groups.includes(resource.group), `${resource.id}: unknown group ${resource.group}`);
    }
});
