#!/usr/bin/env zx

import path from 'node:path';

const metadataPath = process.env.SCRIPTLETS_METADATA_PATH;
const privacyConfigFile = process.env.PRIVACY_CONFIG_FILE;
const manifestFile = process.env.EXTENSION_MANIFEST_PATH ?? 'src/manifest.json';
const androidSettingsPath = process.env.ANDROID_SETTINGS_OUTPUT_PATH;

if (!metadataPath) {
    throw new Error('SCRIPTLETS_METADATA_PATH is required');
}

if (!privacyConfigFile) {
    throw new Error('PRIVACY_CONFIG_FILE is required');
}

if (!androidSettingsPath) {
    throw new Error('ANDROID_SETTINGS_OUTPUT_PATH is required');
}

const metadataAbsolutePath = path.resolve(metadataPath);
const privacyConfigAbsolutePath = path.resolve(privacyConfigFile);
const manifestAbsolutePath = path.resolve(manifestFile);

if (!(await fs.pathExists(metadataAbsolutePath))) {
    throw new Error(`Scriptlet metadata file not found at ${metadataAbsolutePath}`);
}

const androidPrefix = 'android/';
const scriptletsMetadata = {};
const androidMetadata = {};
for (const [key, value] of Object.entries(await fs.readJson(metadataAbsolutePath))) {
    if (key.startsWith(androidPrefix)) {
        androidMetadata[key.slice(androidPrefix.length)] = value;
    } else {
        scriptletsMetadata[key] = value;
    }
}
const scriptletKeys = Object.keys(scriptletsMetadata).sort();
if (scriptletKeys.length === 0) {
    throw new Error(`Scriptlet metadata file has no shared entries: ${metadataAbsolutePath}`);
}
if (Object.keys(androidMetadata).length === 0) {
    throw new Error(`Scriptlet metadata file has no ${androidPrefix} entries: ${metadataAbsolutePath}`);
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

const privacyConfig = await fs.readJson(privacyConfigAbsolutePath);
privacyConfig.settings ??= {};
privacyConfig.settings.version = extensionVersion;
privacyConfig.settings.scriptlets = {
    ...(privacyConfig.settings.scriptlets ?? {}),
    ...scriptletsMetadata,
};

await fs.writeJson(privacyConfigAbsolutePath, privacyConfig, { spaces: 1 });
echo(`Updated ${privacyConfigFile}: settings.version=${extensionVersion}, ${scriptletKeys.length} entries`);

// Override settings replace the shared settings, so the Android copy has every shared entry.
const androidSettings = {
    ...privacyConfig.settings,
    scriptlets: { ...privacyConfig.settings.scriptlets, ...androidMetadata },
};
await fs.writeJson(path.resolve(androidSettingsPath), androidSettings, { spaces: 4 });
echo(`Wrote Android settings to ${androidSettingsPath}: ${Object.keys(androidMetadata).length} Android entries`);
