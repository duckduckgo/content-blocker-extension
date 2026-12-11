#!/usr/bin/env zx

const { version } = await fs.readJson('./web-scriptlets/extension/manifest.json');
await $`mkdir -p dist`;
await $`rm -rf dist/web-scriptlets-apple-staging`;
await $`cp -Rp web-scriptlets/extension dist/web-scriptlets-apple-staging`;
cd('dist/web-scriptlets-apple-staging');
// The apps install the signed bundle from remote config, so the bundled copy is an empty placeholder.
await $`find web-scriptlets -type f -name '*.js' -exec sh -c ': > "$1"' _ {} \\;`;
await $`zip -r ../web-scriptlets-extension-apple-${version}.zip .`;
cd('..');
await $`rm -rf web-scriptlets-apple-staging`;
cd('..');
echo(`Packaged web-scriptlets-extension-apple-${version}.zip`);
