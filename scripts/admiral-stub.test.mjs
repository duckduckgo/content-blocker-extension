import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/scriptlets/main/admiral-stub.js', import.meta.url), 'utf8');

/** @returns {object} the page's global object after the scriptlet ran */
function loadPage() {
    const context = vm.createContext({});
    context.window = context;
    vm.runInContext(source, context);
    return context;
}

test('admiralStub defines a loaded window.admiral that the page cannot replace', () => {
    const page = loadPage();
    assert.equal(page.admiral.loaded, true);
    page.admiral = 'replaced';
    assert.equal(typeof page.admiral, 'function');
});

test("admiralStub reports Admiral as loaded with no ad blocker, so Admiral's payload exits", () => {
    const { admiral } = loadPage();
    const calls = [];
    admiral('cas', '_loaded', (value, exists) => calls.push(['cas', value.anything, exists]));
    admiral('after', 'measure.detected', (result) => calls.push(['after', result.adblocking]));
    admiral('ready', () => calls.push(['ready']));
    assert.deepEqual(calls, [['cas', true, true], ['after', false], ['ready']]);
});

test('admiralStub ignores commands it does not know', () => {
    const { admiral } = loadPage();
    assert.equal(admiral('somethingNew', 1, 2), undefined);
    assert.equal(admiral('cas', '_loaded', 'not a function'), undefined);
});

test('admiralStub leaves no other globals behind', () => {
    assert.deepEqual(Object.keys(loadPage()).sort(), ['window']);
});
