/**
 * Which content scripts and rulesets run. Each `content_scripts` entry and DNR ruleset in the extension manifest is
 * in a group, and the app says which groups are on:
 * - `adBlocking`: the user's ad blocking setting is on
 * - `allUsers`: scripts that run for every user, such as site fixes
 */

/**
 * Used until the app says otherwise. Apps released before groups existed only install the extension for users with
 * ad blocking on, and never send a state.
 */
export const DEFAULT_GROUPS = Object.freeze({ adBlocking: true, allUsers: false });

/**
 * `content_scripts` keys and their `chrome.scripting.RegisteredContentScript` names. Anything else, including
 * `group`, isn't registered.
 */
const REGISTERED_KEYS = Object.freeze({
    js: 'js',
    css: 'css',
    matches: 'matches',
    exclude_matches: 'excludeMatches',
    all_frames: 'allFrames',
    match_origin_as_fallback: 'matchOriginAsFallback',
    run_at: 'runAt',
    world: 'world',
});

/**
 * @typedef {{ adBlocking: boolean, allUsers: boolean }} Groups
 * @typedef {{ id: string, group: string, js: string[], matches: string[], excludeMatches?: string[], world?: string, runAt?: string, allFrames?: boolean }} ContentScript
 * @typedef {{ contentScripts: ContentScript[], rulesets: Record<string, string> }} ContentScriptsConfig
 */

/**
 * Keep only known groups with boolean values, taking the default for anything missing.
 * @param {unknown} input
 * @returns {Groups}
 */
export function normaliseGroups(input) {
    const source = input && typeof input === 'object' ? input : {};
    return Object.fromEntries(
        Object.entries(DEFAULT_GROUPS).map(([group, fallback]) => [group, typeof source[group] === 'boolean' ? source[group] : fallback]),
    );
}

/**
 * Read the groups from an extension manifest. Each content script's id is its files, which a test keeps unique.
 * @param {{ content_scripts?: object[], declarative_net_request?: { rule_resources?: { id: string, group?: string }[] } }} manifest
 * @returns {ContentScriptsConfig}
 */
export function fromManifest(manifest) {
    const contentScripts = (manifest.content_scripts ?? []).map((entry) => {
        const script = { id: entry.js.join(','), group: entry.group };
        for (const [key, name] of Object.entries(REGISTERED_KEYS)) {
            if (key in entry) {
                script[name] = entry[key];
            }
        }
        return script;
    });
    const rulesets = Object.fromEntries((manifest.declarative_net_request?.rule_resources ?? []).map(({ id, group }) => [id, group]));
    return { contentScripts, rulesets };
}

/**
 * @param {Groups} groups
 * @param {ContentScriptsConfig} config
 * @returns {Omit<ContentScript, 'group'>[]} the scripts to register, in the shape `chrome.scripting.registerContentScripts` takes
 */
export function contentScriptsFor(groups, config) {
    return config.contentScripts.filter((script) => groups[script.group] === true).map(({ group: _group, ...script }) => script);
}

/**
 * @param {Groups} groups
 * @param {ContentScriptsConfig} config
 * @returns {{ enableRulesetIds: string[], disableRulesetIds: string[] }}
 */
export function rulesetsFor(groups, config) {
    const rulesets = Object.entries(config.rulesets ?? {});
    return {
        enableRulesetIds: rulesets.filter(([, group]) => groups[group] === true).map(([id]) => id),
        disableRulesetIds: rulesets.filter(([, group]) => groups[group] !== true).map(([id]) => id),
    };
}
