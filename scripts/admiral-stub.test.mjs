import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { buildBundle, loadScriptlets, scriptletsDir } from './build-web-scriptlets.mjs';

const bundle = buildBundle(await loadScriptlets(scriptletsDir));
const rules = [{ scriptlet: 'admiralStub', domains: ['nbcsports.com'] }];

/**
 * @param {string} hostname
 * @returns {object} the page's global object after the wrapped bundle ran
 */
function loadPage(hostname) {
    const context = vm.createContext({ location: { hostname } });
    context.window = context;
    context.top = context;
    vm.runInContext(`(function (rules) {\n${bundle}\n})(${JSON.stringify(rules)});`, context);
    return context;
}

test('admiralStub defines a loaded window.admiral that the page cannot replace', () => {
    const page = loadPage('www.nbcsports.com');
    assert.equal(page.admiral.loaded, true);
    page.admiral = 'replaced';
    assert.equal(typeof page.admiral, 'function');
});

test("admiralStub reports Admiral as loaded with no ad blocker, so Admiral's payload exits", () => {
    const { admiral } = loadPage('nbcsports.com');
    const calls = [];
    admiral('cas', '_loaded', (value, exists) => calls.push(['cas', value.anything, exists]));
    admiral('after', 'measure.detected', (result) => calls.push(['after', result.adblocking]));
    admiral('ready', () => calls.push(['ready']));
    assert.deepEqual(calls, [['cas', true, true], ['after', false], ['ready']]);
});

test('admiralStub ignores commands it does not know', () => {
    const { admiral } = loadPage('nbcsports.com');
    assert.equal(admiral('somethingNew', 1, 2), undefined);
    assert.equal(admiral('cas', '_loaded', 'not a function'), undefined);
});

test('admiralStub does nothing on sites without a rule', () => {
    assert.equal(loadPage('example.com').admiral, undefined);
});
