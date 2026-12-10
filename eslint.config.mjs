import ddgConfig from '@duckduckgo/eslint-config';
import globals from 'globals';

export default [
    ...ddgConfig,
    {
        ignores: ['src/scriptlets/**/ublock-*.js', 'scripts/fixtures/**'],
    },
    {
        files: ['scripts/*.mjs'],
        languageOptions: {
            globals: {
                ...globals.node,
                $: 'readonly',
                cd: 'readonly',
                echo: 'readonly',
                fs: 'readonly',
            },
        },
    },
    {
        files: ['background/*.js'],
        languageOptions: {
            globals: { ...globals.browser, ...globals.webextensions },
        },
    },
    {
        files: ['src/content-scripts/**/*.js', 'src/scriptlets/**/*.js'],
        languageOptions: {
            sourceType: 'script',
            globals: globals.browser,
        },
    },
];
