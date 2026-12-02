import fs from 'fs';
import { mergeContentScripts } from './merge-content-scripts.mjs';
import { pruneScriptlet } from './prune-scriptlet.mjs';

const includeExperimentalScriptlets = true;
// Scriptlets from all included lists are merged into a single file per world, named after the
// first list, so that each scriptlet function is only included once.
const outputName = 'ublock-filters';
const includeLists = ['ublock-filters', ...(includeExperimentalScriptlets ? ['ublock-experimental'] : [])];
// Scriptlet files kept as empty placeholders, so their paths stay valid for anything that loads
// them by name.
const placeholderNames = ['ublock-experimental'];
const includeHosts = ['www.youtube.com', 'youtube.com', 'tv.youtube.com', 'm.youtube.com', 'music.youtube.com'];
const includeMatches = ['*://*.youtube.com/*'];
const uBOLRef = 'refs/heads/main';
const rulesetsPath = 'chromium/rulesets';
const uBOLBaseURL = `https://raw.githubusercontent.com/uBlockOrigin/uBOL-home/${uBOLRef}/${rulesetsPath}`;

/** @type {Map<string, Promise<string>>} */
const fetchCache = new Map();

/**
 * Fetch a file from the uBOL rulesets, once per run.
 * @param {string} path relative to the rulesets directory
 * @returns {Promise<string>}
 */
function fetchRuleset(path) {
    if (!fetchCache.has(path)) {
        fetchCache.set(
            path,
            fetch(`${uBOLBaseURL}/${path}`).then((response) => {
                if (!response.ok) {
                    throw new Error(`Failed to fetch ${path}: ${response.status}`);
                }
                return response.text();
            }),
        );
    }
    return fetchCache.get(path);
}

(async () => {
    // fetch scriptlets and filter for included filter lists
    console.log('[Fetch scriptlet-details.json]');
    const scriptletDetails = JSON.parse(await fetchRuleset('scriptlet-details.json'));
    console.log(` - Available filter lists: ${scriptletDetails.map((pair) => pair[0]).join(', ')}`);
    console.log(` - Selected filter lists: ${includeLists.join(', ')}`);

    // Group the included lists by world (MAIN / ISOLATED), in includeLists order.
    /** @type {Map<string, string[]>} */
    const listsByContext = new Map();
    for (const list of includeLists) {
        const scriptlets = scriptletDetails.find(([name]) => name === list)?.[1];
        if (!scriptlets) {
            throw new Error(`Filter list ${list} not found in scriptlet-details.json`);
        }
        for (const context of Object.keys(scriptlets)) {
            if (scriptlets[context][0] !== '*' && scriptlets[context][0] !== 'www.youtube.com') {
                console.warn(`Skipping scriptlet ${list} for context ${context}: only wildcard is supported`);
                continue;
            }
            listsByContext.set(context, [...(listsByContext.get(context) ?? []), list]);
        }
    }

    const contentScripts = [];
    /**
     * @param {string} scriptletName path relative to src/scriptlets
     * @param {string} context world to inject the scriptlet into
     */
    const addContentScript = (scriptletName, context) => {
        contentScripts.push({
            matches: includeMatches,
            js: [`scriptlets/${scriptletName}`],
            all_frames: false,
            run_at: 'document_start',
            world: context,
        });
    };
    for (const [context, lists] of listsByContext) {
        const contextDir = context.toLowerCase();
        const scriptletName = `${contextDir}/${outputName}.js`;
        console.log(`[Fetch ${scriptletName} from ${lists.join(', ')}]`);
        const [begin, end, ...rulesets] = await Promise.all(
            ['scriptlet-begin', 'scriptlet-end', ...lists].map((name) => fetchRuleset(`scripting/scriptlet/${contextDir}/${name}.js`)),
        );
        fs.writeFileSync(`src/scriptlets/${scriptletName}`, pruneScriptlet({ begin, rulesets, end }, includeHosts));
        addContentScript(scriptletName, context);
    }
    for (const name of placeholderNames) {
        for (const context of listsByContext.keys()) {
            const scriptletName = `${context.toLowerCase()}/${name}.js`;
            console.log(`[Write empty ${scriptletName}]`);
            fs.writeFileSync(`src/scriptlets/${scriptletName}`, '');
            addContentScript(scriptletName, context);
        }
    }
    const manifest = JSON.parse(fs.readFileSync(`src/manifest.json`, 'utf8'));
    manifest.content_scripts = mergeContentScripts(contentScripts, manifest.content_scripts);
    manifest.version = new Date()
        .toISOString()
        .slice(0, 10)
        .split('-')
        .map((v) => parseInt(v, 10))
        .join('.');
    fs.writeFileSync(`src/manifest.json`, JSON.stringify(manifest, null, 4));
    console.log(`[Updated manifest.json with ${manifest.content_scripts.length} content scripts]`);
})();
