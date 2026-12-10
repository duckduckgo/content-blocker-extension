/**
 * `src/manifest.json` puts each content script and DNR ruleset in a group, which isn't a manifest field. Each package
 * gets a manifest built from it, and carries it unchanged as `extension-manifest.json`:
 * - neither package has static content scripts, and their background registers each group's scripts (see `background/`)
 * - the Apple package's background asks the app for its state over native messaging
 */

/**
 * The name the full manifest is bundled and published under. Apple apps write any published name as a file in the
 * extension folder, so publishing it as `manifest.json` would replace older apps' manifest.
 */
export const EXTENSION_MANIFEST_NAME = 'extension-manifest.json';

/**
 * @param {string} path a published file, relative to `src/`
 * @returns {string} the name it's published under
 */
export function publishedName(path) {
    return path === 'manifest.json' ? EXTENSION_MANIFEST_NAME : path;
}

/**
 * @template {{ group?: string }} T
 * @param {T} entry
 * @returns {Omit<T, 'group'>}
 */
function withoutGroup({ group: _group, ...entry }) {
    return entry;
}

/**
 * @param {object} source the full manifest
 * @returns {object} the crx manifest: no static content scripts and every ruleset off, for the background to switch
 */
export function crxManifest(source) {
    const { content_scripts: _contentScripts, declarative_net_request: dnr, ...manifest } = source;
    if (dnr) {
        manifest.declarative_net_request = {
            ...dnr,
            rule_resources: dnr.rule_resources.map((resource) => ({ ...withoutGroup(resource), enabled: false })),
        };
    }
    return manifest;
}

/**
 * @param {object} source the full manifest
 * @returns {object} the Apple package's manifest: the crx's, with the permission to ask the app for its state. Windows
 * sets the state over DevTools, so the crx doesn't ask for it.
 */
export function appleManifest(source) {
    const manifest = crxManifest(source);
    return { ...manifest, permissions: [...(manifest.permissions ?? []), 'nativeMessaging'] };
}
