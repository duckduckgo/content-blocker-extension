#!/usr/bin/env zx
import { EXTENSION_MANIFEST_NAME, appleManifest, crxManifest } from './extension-manifests.mjs';

const manifest = await fs.readJson('./src/manifest.json');
const { version } = manifest;
await $`mkdir -p dist`;

/**
 * Copy `src/` to a staging folder with the package's own manifest, the full one beside it, and the background.
 * @param {string} staging
 * @param {object} packageManifest
 */
async function stage(staging, packageManifest) {
    await $`rm -rf ${staging}`;
    await $`cp -Rp src ${staging}`;
    await fs.writeJson(`${staging}/manifest.json`, packageManifest, { spaces: 4 });
    await fs.writeJson(`${staging}/${EXTENSION_MANIFEST_NAME}`, manifest, { spaces: 4 });
    await $`cp background/background.js background/script-groups.js ${staging}/`;
}

await stage('dist/crx-staging', crxManifest(manifest));
cd('dist/crx-staging');
await $`zip -r ../content-blocker-extension-${version}.zip .`;
cd('../..');
await $`rm -rf dist/crx-staging`;
echo(`Packaged content-blocker-extension-${version}.zip`);

await stage('dist/apple-staging', appleManifest(manifest));
cd('dist/apple-staging');
await $`find scriptlets -type f -name '*.js' -exec sh -c ': > "$1"' _ {} \\;`;
await $`zip -r ../content-blocker-extension-apple-${version}.zip .`;
cd('../..');
await $`rm -rf dist/apple-staging`;
echo(`Packaged content-blocker-extension-apple-${version}.zip`);

const pathToPrivateKey = process.env.CRX_SIGNING_KEY;
if (!pathToPrivateKey) {
    console.warn('CRX_SIGNING_KEY is not set. Skipping crx3 signing.');
    process.exit(0);
}

await $`npx crx3-new ${pathToPrivateKey} < ./dist/content-blocker-extension-${version}.zip > ./dist/content-blocker-extension-${version}.crx`;
echo(`Packaged content-blocker-extension-${version}.crx`);
