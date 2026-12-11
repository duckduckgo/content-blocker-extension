# DuckDuckGo YouTube Content Blocker Extension

An MV3 browser extension that supports YouTube ad blocking in DuckDuckGo browsers. It loads a limited subset of content blocker scriptlets imported from [uBlock Origin Lite](uBOL), which we prune to only include arguments for the targeted sites.

Any issues with the feature itself are best reported via our in-browser form. Click on the shield in the URL bar, then "Report a problem with this site". For more general feedback, check out our [contact page](https://duckduckgo.com/duckduckgo-help-pages/company/contact-us).

The extension and scriptlets are licensed under GPLv3.

## Web scriptlets

Web scriptlets fix site issues for every user, whether or not they've turned on ad blocking. Each scriptlet is a function in `web-scriptlets/scriptlets/`, exported under the camel-cased file name (`admiral-stub.mjs` exports `admiralStub`). It can only use its parameters and built-ins, because the build copies its source.

`npm run build-web-scriptlets` writes them into one bundle, `web-scriptlets/extension/web-scriptlets/main/scriptlets.js`, and moves the version in `web-scriptlets/extension/manifest.json` on when the bundle changes. Merging a version change releases it: CI signs and publishes the bundle and opens a privacy-configuration PR that updates `webScriptlets.settings.version` and `settings.scriptlets`.

Where each scriptlet runs is set in privacy-configuration, in `webScriptlets.settings.rules`:

```json
{ "scriptlet": "admiralStub", "args": [], "domains": ["example.com"], "excludeDomains": ["shop.example.com"] }
```

`domains` match their subdomains too, and `"*"` matches every site. The apps check the bundle's signature, wrap it as `(function (rules) { … })(rules)` and inject it into the page's main world at document start. The bundle runs in the top frame only, calling each rule's scriptlet with its `args` when the rule applies to the page's host.

[uBOL]: https://github.com/uBlockOrigin/uBOL-home/tree/main
