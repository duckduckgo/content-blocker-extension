#!/usr/bin/env zx

import path from 'node:path';
import { pathToFileURL } from 'node:url';

const metadataPath = process.env.SCRIPTLETS_METADATA_PATH;
const privacyConfigDir = process.env.PRIVACY_CONFIG_DIR;
const privacyConfigFile = process.env.PRIVACY_CONFIG_FILE;
const manifestFile = process.env.EXTENSION_MANIFEST_PATH ?? 'src/manifest.json';

if (!metadataPath) {
    throw new Error('SCRIPTLETS_METADATA_PATH is required');
}

if (!privacyConfigDir) {
    throw new Error('PRIVACY_CONFIG_DIR is required');
}

if (!privacyConfigFile) {
    throw new Error('PRIVACY_CONFIG_FILE is required');
}

const metadataAbsolutePath = path.resolve(metadataPath);
const privacyConfigAbsolutePath = path.resolve(privacyConfigFile);
const setJsoncPathScript = path.resolve(privacyConfigDir, 'scripts/set-jsonc-path.mjs');
const manifestAbsolutePath = path.resolve(manifestFile);

if (!(await fs.pathExists(metadataAbsolutePath))) {
    throw new Error(`Scriptlet metadata file not found at ${metadataAbsolutePath}`);
}

const scriptletsMetadata = await fs.readJson(metadataAbsolutePath);
const scriptletKeys = Object.keys(scriptletsMetadata).sort();
if (scriptletKeys.length === 0) {
    throw new Error(`Scriptlet metadata file is empty: ${metadataAbsolutePath}`);
}

if (!(await fs.pathExists(privacyConfigAbsolutePath))) {
    throw new Error(`Privacy config file not found at ${privacyConfigAbsolutePath}`);
}

if (!(await fs.pathExists(manifestAbsolutePath))) {
    throw new Error(`Extension manifest not found at ${manifestAbsolutePath}`);
}

const manifest = await fs.readJson(manifestAbsolutePath);
const extensionVersion = manifest.version;
if (typeof extensionVersion !== 'string' || extensionVersion.length === 0) {
    throw new Error(`Missing or invalid version in ${manifestAbsolutePath}`);
}

if (!(await fs.pathExists(setJsoncPathScript))) {
    throw new Error(`set-jsonc-path.mjs not found at ${setJsoncPathScript}`);
}

// Use privacy-configuration's own JSONC helper (and its jsonc-parser install) so
// comments outside the edited values survive.
const { parseJsonc, setJsoncAtPath } = await import(pathToFileURL(setJsoncPathScript).href);

let privacyConfigText = await fs.readFile(privacyConfigAbsolutePath, 'utf8');
const privacyConfig = parseJsonc(privacyConfigText, privacyConfigAbsolutePath);
const scriptlets = {
    ...(privacyConfig.settings?.scriptlets ?? {}),
    ...scriptletsMetadata,
};

privacyConfigText = setJsoncAtPath(privacyConfigText, 'settings.version', JSON.stringify(extensionVersion));
privacyConfigText = setJsoncAtPath(privacyConfigText, 'settings.scriptlets', JSON.stringify(scriptlets));

await fs.writeFile(privacyConfigAbsolutePath, privacyConfigText);
echo(`Updated ${privacyConfigFile}: settings.version=${extensionVersion}, ${scriptletKeys.length} entries`);
