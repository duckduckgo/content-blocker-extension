import ddgConfig from '@duckduckgo/eslint-config';
import globals from 'globals';

export default [
    ...ddgConfig,
    {
        ignores: ['src/scriptlets/**', 'src/android/**', 'scripts/fixtures/**'],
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
        files: ['src/content-scripts/**/*.js', 'src/custom-scriptlets/**/*.js'],
        languageOptions: {
            sourceType: 'script',
            globals: globals.browser,
        },
    },
];
