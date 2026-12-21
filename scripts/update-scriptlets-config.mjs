#!/usr/bin/env zx

import path from 'node:path';
import { pathToFileURL } from 'node:url';

const metadataPath = process.env.SCRIPTLETS_METADATA_PATH;
const privacyConfigDir = process.env.PRIVACY_CONFIG_DIR;
const privacyConfigFile = 'features/ad-blocking-extension.jsonc';
const manifestFile = process.env.EXTENSION_MANIFEST_PATH ?? 'src/manifest.json';

if (!metadataPath) {
    throw new Error('SCRIPTLETS_METADATA_PATH is required');
}

if (!privacyConfigDir) {
    throw new Error('PRIVACY_CONFIG_DIR is required');
}

const metadataAbsolutePath = path.resolve(metadataPath);
const privacyConfigAbsolutePath = path.resolve(privacyConfigDir, privacyConfigFile);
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

// Edit with privacy-configuration's own JSONC helpers (and its jsonc-parser
// install) so comments outside the edited values survive.
const importPrivacyConfigScript = (script) => import(pathToFileURL(path.resolve(privacyConfigDir, 'scripts', script)).href);
const { parseJsonc } = await importPrivacyConfigScript('set-jsonc-path.mjs');
const { editJsonc } = await importPrivacyConfigScript('config-files.mjs');

let privacyConfigText = await fs.readFile(privacyConfigAbsolutePath, 'utf8');
const privacyConfig = parseJsonc(privacyConfigText, privacyConfigAbsolutePath);
const scriptlets = {
    ...(privacyConfig.settings?.scriptlets ?? {}),
    ...scriptletsMetadata,
};

privacyConfigText = editJsonc(privacyConfigText, ['settings', 'version'], extensionVersion);
privacyConfigText = editJsonc(privacyConfigText, ['settings', 'scriptlets'], scriptlets);

await fs.writeFile(privacyConfigAbsolutePath, privacyConfigText);
echo(`Updated ${privacyConfigFile}: settings.version=${extensionVersion}, ${scriptletKeys.length} entries`);
