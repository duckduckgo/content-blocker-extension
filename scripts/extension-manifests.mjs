/**
 * `src/manifest.json` puts each content script and DNR ruleset in a group, which isn't a manifest field. Each package
 * gets a manifest built from it, and carries it unchanged as `extension-manifest.json`:
 * - the crx has no static content scripts, and its background registers each group's scripts (see `background/`)
 * - the Apple package runs the `adBlocking` group until the app writes a manifest for its own state
 */
import { DEFAULT_GROUPS } from '../background/script-groups.js';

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
 * @param {(group: string) => boolean} isOn
 * @returns {object} the manifest with only the content scripts of groups that are on, and each ruleset enabled by its group
 */
function manifestFor(source, isOn) {
    const { content_scripts: contentScripts, declarative_net_request: dnr, ...rest } = source;
    const manifest = { ...rest };
    if (dnr) {
        manifest.declarative_net_request = {
            ...dnr,
            rule_resources: dnr.rule_resources.map((resource) => ({ ...withoutGroup(resource), enabled: isOn(resource.group) })),
        };
    }
    const kept = (contentScripts ?? []).filter((entry) => isOn(entry.group)).map(withoutGroup);
    if (kept.length > 0) {
        manifest.content_scripts = kept;
    }
    return manifest;
}

/**
 * @param {object} source the full manifest
 * @param {Record<string, boolean>} groups
 * @returns {object} the manifest an app writes for its state
 */
export function manifestForGroups(source, groups) {
    return manifestFor(source, (group) => groups[group] === true);
}

/**
 * @param {object} source the full manifest
 * @returns {object} the crx manifest: no static content scripts and every ruleset off, for the background to switch
 */
export function crxManifest(source) {
    return manifestFor(source, () => false);
}

/**
 * @param {object} source the full manifest
 * @returns {object} the Apple package's manifest, as it runs before the app writes one
 */
export function appleManifest(source) {
    return manifestForGroups(source, DEFAULT_GROUPS);
}
