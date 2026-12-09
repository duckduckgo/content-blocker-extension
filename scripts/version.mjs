import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const manifestPath = fileURLToPath(new URL('../src/manifest.json', import.meta.url));

/**
 * @param {Date} date
 * @returns {string} the UTC date as `YYYY.M.D`
 */
export function dateVersion(date) {
    return date
        .toISOString()
        .slice(0, 10)
        .split('-')
        .map((part) => parseInt(part, 10))
        .join('.');
}

/**
 * The release workflow skips a version that's already tagged, so a second change on the same day gets a suffix.
 * @param {string} current
 * @param {string} today
 * @returns {string}
 */
export function nextVersion(current, today) {
    if (current === today) {
        return `${today}.1`;
    }
    if (current.startsWith(`${today}.`)) {
        return `${today}.${Number(current.slice(today.length + 1)) + 1}`;
    }
    return today;
}

/**
 * Move `src/manifest.json` to the next version, which releases the extension once merged.
 * @param {Date} [now]
 * @returns {string} the new version
 */
export function bumpManifestVersion(now = new Date()) {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    manifest.version = nextVersion(manifest.version, dateVersion(now));
    fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 4)}\n`);
    return manifest.version;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    console.log(`[Bumped manifest.json to ${bumpManifestVersion()}]`);
}
