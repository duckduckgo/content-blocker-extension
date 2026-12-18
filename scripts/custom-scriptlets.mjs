import fs from 'node:fs';

/**
 * Custom scriptlets for one world, appended to the generated Android ublock-filters bundle because the
 * apps only accept the existing scriptlet file names. Each must return early unless the page's
 * hostname matches its target site.
 * @param {string} dir folder with the scriptlets for one world, such as src/custom-scriptlets/main
 * @returns {string}
 */
export function readCustomScriptlets(dir) {
    if (!fs.existsSync(dir)) {
        return '';
    }
    return fs
        .readdirSync(dir)
        .filter((name) => name.endsWith('.js'))
        .sort()
        .map((name) => `\n${fs.readFileSync(`${dir}/${name}`, 'utf8')}`)
        .join('');
}
