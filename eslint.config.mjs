import ddgConfig from '@duckduckgo/eslint-config';
import globals from 'globals';

export default [
    ...ddgConfig,
    {
        ignores: ['src/scriptlets/**', 'scripts/fixtures/**', 'web-scriptlets/extension/web-scriptlets/**'],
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
        files: ['web-scriptlets/scriptlets/**/*.mjs'],
        languageOptions: {
            globals: globals.browser,
        },
    },
    {
        files: ['src/content-scripts/**/*.js'],
        languageOptions: {
            sourceType: 'script',
            globals: globals.browser,
        },
    },
];
