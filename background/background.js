import { DEFAULT_GROUPS, contentScriptsFor, fromManifest, normaliseGroups, rulesetsFor } from './script-groups.js';

let queue = Promise.resolve();

/**
 * Run tasks one at a time, so two state changes can't interleave their unregister and register calls.
 * @template T
 * @param {() => Promise<T>} task
 * @returns {Promise<T>}
 */
function enqueue(task) {
    const run = queue.then(task);
    queue = run.catch((error) => console.error('Failed to apply script groups', error));
    return run;
}

/**
 * The package's own manifest has no `content_scripts`, since static ones can't be turned off. The full manifest, with
 * each entry's group, is bundled next to it as `extension-manifest.json`.
 */
async function loadConfig() {
    const response = await fetch(chrome.runtime.getURL('extension-manifest.json'));
    return fromManifest(await response.json());
}

export async function getState() {
    const { groups } = await chrome.storage.local.get('groups');
    const registered = await chrome.scripting.getRegisteredContentScripts();
    const rulesets = await chrome.declarativeNetRequest.getEnabledRulesets();
    return { groups, registered: registered.map((script) => script.id), rulesets };
}

/**
 * @param {import('./script-groups.js').Groups} groups
 */
async function applyGroups(groups) {
    const config = await loadConfig();
    const scripts = contentScriptsFor(groups, config);
    // Re-registering leaves a moment with no scripts, so skip it when nothing changed since the last run.
    const applied = JSON.stringify({ groups, scripts, rulesets: config.rulesets });
    const stored = await chrome.storage.local.get('applied');
    const registered = await chrome.scripting.getRegisteredContentScripts();
    const sameIds = registered.map((script) => script.id).join() === scripts.map((script) => script.id).join();
    if (stored.applied !== applied || !sameIds) {
        await chrome.scripting.unregisterContentScripts();
        if (scripts.length > 0) {
            await chrome.scripting.registerContentScripts(scripts);
        }
        await chrome.declarativeNetRequest.updateEnabledRulesets(rulesetsFor(groups, config));
    }
    await chrome.storage.local.set({ groups, applied });
    return getState();
}

/**
 * Called by the app on Windows (over DevTools) whenever the user's ad blocking or the all-users flag changes.
 * @param {unknown} groups `{ adBlocking: boolean, allUsers: boolean }`
 */
export function setGroups(groups) {
    const normalised = normaliseGroups(groups);
    return enqueue(() => applyGroups(normalised));
}

/**
 * Apply the last state the app sent, or the default, as the first queued task so a call from the app can't be
 * overtaken by it.
 */
export function start() {
    return enqueue(async () => {
        const { groups } = await chrome.storage.local.get('groups');
        return applyGroups(normaliseGroups(groups ?? DEFAULT_GROUPS));
    });
}

globalThis.setGroups = setGroups;
globalThis.getState = getState;
start().catch((error) => console.error('Failed to start script groups', error));
