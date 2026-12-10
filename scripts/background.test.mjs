import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const manifest = JSON.parse(readFileSync(new URL('../src/manifest.json', import.meta.url), 'utf8'));
const idsOf = (group) => manifest.content_scripts.filter((entry) => entry.group === group).map((entry) => entry.js.join(','));
const adBlockingIds = idsOf('adBlocking');
const allUsersIds = idsOf('allUsers');

const registeredKeys = ['id', 'js', 'css', 'matches', 'excludeMatches', 'allFrames', 'matchOriginAsFallback', 'runAt', 'world'];

let instance = 0;

/**
 * Load a fresh copy of the background against a fake extension API.
 * @param {{ stored?: object, nativeState?: object | Error }} [options]
 */
async function loadBackground({ stored = {}, nativeState } = {}) {
    const storage = { ...stored };
    const calls = { register: 0, unregister: 0, native: [] };
    let registered = [];
    let enabledRulesets = [];
    const runtime = {
        getURL: (path) => `chrome-extension://test/${path}`,
    };
    if (nativeState !== undefined) {
        runtime.sendNativeMessage = async (appId, message) => {
            calls.native.push({ appId, message });
            if (nativeState instanceof Error) {
                throw nativeState;
            }
            return { featureName: message.featureName, result: nativeState, id: message.id };
        };
    }
    globalThis.fetch = async (url) => {
        assert.equal(url, 'chrome-extension://test/extension-manifest.json');
        return { json: async () => structuredClone(manifest) };
    };
    globalThis.chrome = {
        runtime,
        storage: {
            local: {
                // Answer a tick later, as the real storage does, so calls can arrive while a read is pending.
                get: async (key) => {
                    await new Promise((resolve) => setTimeout(resolve));
                    return key in storage ? { [key]: structuredClone(storage[key]) } : {};
                },
                set: async (values) => Object.assign(storage, structuredClone(values)),
            },
        },
        scripting: {
            getRegisteredContentScripts: async () => registered.map((script) => ({ ...script })),
            unregisterContentScripts: async () => {
                calls.unregister++;
                registered = [];
            },
            registerContentScripts: async (scripts) => {
                calls.register++;
                for (const script of scripts) {
                    assert.deepEqual(
                        Object.keys(script).filter((key) => !registeredKeys.includes(key)),
                        [],
                        'only registerContentScripts fields are registered',
                    );
                }
                registered = [...registered, ...scripts];
            },
        },
        declarativeNetRequest: {
            getEnabledRulesets: async () => [...enabledRulesets],
            updateEnabledRulesets: async ({ enableRulesetIds, disableRulesetIds }) => {
                enabledRulesets = [...new Set([...enabledRulesets.filter((id) => !disableRulesetIds.includes(id)), ...enableRulesetIds])];
            },
        },
    };
    const background = await import(`../background/background.js?instance=${++instance}`);
    return { background, storage, calls, registeredIds: () => registered.map((script) => script.id) };
}

/** Wait for the start-up tasks the module queued when it loaded. */
async function started(background) {
    return background.start();
}

test('with no state from the app, it runs the ad blocking group and the YouTube ruleset', async () => {
    const { background, registeredIds } = await loadBackground();
    const state = await started(background);
    assert.deepEqual(registeredIds(), adBlockingIds);
    assert.deepEqual(state.rulesets, ['youtube']);
    assert.deepEqual(state.groups, { adBlocking: true, allUsers: false });
});

test('setGroups switches to the all-users group and turns the YouTube ruleset off', async () => {
    const { background, registeredIds, storage } = await loadBackground();
    await started(background);
    const state = await globalThis.setGroups({ adBlocking: false, allUsers: true });
    assert.deepEqual(registeredIds(), allUsersIds);
    assert.deepEqual(state.rulesets, []);
    assert.deepEqual(storage.groups, { adBlocking: false, allUsers: true });
});

test('the last state the app sent is restored when the background starts again', async () => {
    const { background, registeredIds } = await loadBackground({ stored: { groups: { adBlocking: false, allUsers: true } } });
    await started(background);
    assert.deepEqual(registeredIds(), allUsersIds);
});

test('calls made while it starts are applied after the restored state, in order', async () => {
    const { registeredIds } = await loadBackground({ stored: { groups: { adBlocking: false, allUsers: false } } });
    await Promise.all([
        globalThis.setGroups({ adBlocking: true, allUsers: true }),
        globalThis.setGroups({ adBlocking: false, allUsers: true }),
    ]);
    // Let the start-up tasks finish without starting again, which would re-apply the stored state.
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.deepEqual(registeredIds(), allUsersIds);
});

test('an unchanged state does not re-register the scripts', async () => {
    const { background, calls } = await loadBackground();
    await started(background);
    const registrations = calls.register;
    await globalThis.setGroups({ adBlocking: true, allUsers: false });
    assert.equal(calls.register, registrations);
});

test('where the app answers native messages, its state wins over the stored one', async () => {
    const { background, registeredIds, calls } = await loadBackground({
        stored: { groups: { adBlocking: true, allUsers: false } },
        nativeState: { adBlocking: false, allUsers: true },
    });
    await started(background);
    assert.deepEqual(registeredIds(), allUsersIds);
    assert.deepEqual(calls.native[0].message.featureName, 'adBlocking');
    assert.deepEqual(calls.native[0].message.method, 'getState');
});

test('a failed native message keeps the stored state', async () => {
    const { background, registeredIds } = await loadBackground({
        stored: { groups: { adBlocking: false, allUsers: true } },
        nativeState: new Error('no handler'),
    });
    await started(background);
    assert.deepEqual(registeredIds(), allUsersIds);
});
