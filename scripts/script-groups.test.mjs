import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_GROUPS, contentScriptsFor, normaliseGroups, rulesetsFor } from '../src/script-groups.js';

const config = {
    contentScripts: [
        { id: 'youtube', group: 'adBlocking', js: ['scriptlets/main/ublock-filters.js'], matches: ['*://*.youtube.com/*'] },
        { id: 'site-fix', group: 'allUsers', js: ['scriptlets/main/site-fix.js'], matches: ['*://*.example.com/*'] },
        { id: 'unknown', group: 'somethingElse', js: ['scriptlets/main/other.js'], matches: ['<all_urls>'] },
    ],
    rulesets: { youtube: 'adBlocking' },
};

test('without a state from the app, ad blocking scripts run and all-users scripts do not', () => {
    assert.deepEqual(normaliseGroups(undefined), { adBlocking: true, allUsers: false });
    assert.deepEqual(normaliseGroups(undefined), DEFAULT_GROUPS);
});

test('the app state replaces the default per group, ignoring unknown groups and non-boolean values', () => {
    assert.deepEqual(normaliseGroups({ adBlocking: false }), { adBlocking: false, allUsers: false });
    assert.deepEqual(normaliseGroups({ allUsers: true, other: true }), { adBlocking: true, allUsers: true });
    assert.deepEqual(normaliseGroups({ adBlocking: 'false', allUsers: 1 }), DEFAULT_GROUPS);
});

test('only the scripts of groups that are on are registered, without their group', () => {
    assert.deepEqual(
        contentScriptsFor({ adBlocking: false, allUsers: true }, config).map((script) => script.id),
        ['site-fix'],
    );
    assert.deepEqual(
        contentScriptsFor({ adBlocking: true, allUsers: true }, config).map((script) => script.id),
        ['youtube', 'site-fix'],
    );
    assert.equal('group' in contentScriptsFor({ adBlocking: true, allUsers: false }, config)[0], false);
});

test('a script in an unknown group never runs', () => {
    assert.equal(
        contentScriptsFor({ adBlocking: true, allUsers: true }, config).some((script) => script.id === 'unknown'),
        false,
    );
});

test('rulesets follow their group', () => {
    assert.deepEqual(rulesetsFor({ adBlocking: true, allUsers: false }, config), { enableRulesetIds: ['youtube'], disableRulesetIds: [] });
    assert.deepEqual(rulesetsFor({ adBlocking: false, allUsers: true }, config), { enableRulesetIds: [], disableRulesetIds: ['youtube'] });
    assert.deepEqual(rulesetsFor(DEFAULT_GROUPS, { contentScripts: [] }), { enableRulesetIds: [], disableRulesetIds: [] });
});
