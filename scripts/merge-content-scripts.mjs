/**
 * `npm run update` regenerates the uBlock Origin Lite entries in the manifest's `content_scripts`, which would drop any
 * entry we maintain by hand. The generated files are always `scriptlets/<world>/ublock-<list>.js`, so we can tell
 * the two apart by their `js` paths and re-append ours.
 */

const generatedPath = /^scriptlets\/(main|isolated)\/ublock-[a-z-]+\.js$/;

/**
 * A content script is generated iff every file it injects is a uBlock Origin Lite bundle. Anything else, including
 * an entry with no `js` at all, is treated as hand-maintained, so an unrecognised entry is preserved rather than
 * silently dropped.
 * @param {{ js?: string[] }} entry
 * @returns {boolean}
 */
export function isGeneratedContentScript(entry) {
    const paths = entry && entry.js;
    if (!Array.isArray(paths) || paths.length === 0) {
        return false;
    }
    return paths.every((path) => typeof path === 'string' && generatedPath.test(path));
}

/**
 * Combine freshly generated scriptlet entries with the hand-maintained entries already present, preserving the
 * relative order of each group.
 * @param {{ js?: string[] }[]} generated entries built from the uBOL scriptlets
 * @param {{ js?: string[] }[]} existing the current `content_scripts`
 * @returns {{ js?: string[] }[]}
 */
export function mergeContentScripts(generated, existing) {
    const firstParty = (existing || []).filter((entry) => !isGeneratedContentScript(entry));
    return [...generated, ...firstParty];
}
