import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { matchesDomain, ruleApplies, runRules } from '../web-scriptlets/runner.mjs';
import { buildBundle, bundlePath, loadScriptlets, nextVersion, scriptletName, scriptletsDir } from './build-web-scriptlets.mjs';

const testScriptlet = {
    name: 'recordCall',
    source: 'function recordCall(...args) { calls.push(args); }',
};

/**
 * Run the bundle the way the apps inject it, wrapped with the rules from config.
 * @param {string} bundle
 * @param {unknown} rules
 * @param {{ hostname: string, framed?: boolean }} page
 * @returns {{ calls: unknown[][], globals: string[] }} scriptlet calls, and globals the bundle left behind
 */
function runInPage(bundle, rules, { hostname, framed = false }) {
    const context = vm.createContext({ location: { hostname }, calls: [] });
    context.window = context;
    context.top = framed ? {} : context;
    const before = new Set(Object.keys(context));
    vm.runInContext(`(function (rules) {\n${bundle}\n})(${JSON.stringify(rules)});`, context);
    const globals = Object.keys(context).filter((key) => !before.has(key));
    return { calls: JSON.parse(JSON.stringify(context.calls)), globals };
}

test('a domain matches itself and its subdomains, and "*" matches every host', () => {
    assert.equal(matchesDomain('nbcsports.com', 'nbcsports.com'), true);
    assert.equal(matchesDomain('www.nbcsports.com', 'nbcsports.com'), true);
    assert.equal(matchesDomain('notnbcsports.com', 'nbcsports.com'), false);
    assert.equal(matchesDomain('nbcsports.com.example', 'nbcsports.com'), false);
    assert.equal(matchesDomain('example.org', '*'), true);
});

test('a rule applies on its domains unless an excluded domain matches', () => {
    const rule = { scriptlet: 'x', domains: ['example.com'], excludeDomains: ['shop.example.com'] };
    assert.equal(ruleApplies(rule, 'www.example.com'), true);
    assert.equal(ruleApplies(rule, 'shop.example.com'), false);
    assert.equal(ruleApplies(rule, 'cart.shop.example.com'), false);
    assert.equal(ruleApplies(rule, 'example.org'), false);
    assert.equal(ruleApplies({ scriptlet: 'x', domains: ['*'], excludeDomains: ['example.com'] }, 'example.com'), false);
    assert.equal(ruleApplies({ scriptlet: 'x' }, 'example.com'), false);
});

test('runRules calls each applying scriptlet with its args', () => {
    const calls = [];
    const scriptlets = { a: (...args) => calls.push(['a', ...args]), b: (...args) => calls.push(['b', ...args]) };
    runRules(
        [
            { scriptlet: 'a', args: [1, 'x', { y: true }], domains: ['example.com'] },
            { scriptlet: 'b', domains: ['example.org'] },
            { scriptlet: 'b', domains: ['*'] },
        ],
        scriptlets,
        'example.com',
    );
    assert.deepEqual(calls, [['a', 1, 'x', { y: true }], ['b']]);
});

test('runRules skips unknown scriptlets, including names inherited from Object', () => {
    const calls = [];
    runRules(
        [
            { scriptlet: 'missing', domains: ['*'] },
            { scriptlet: 'constructor', domains: ['*'] },
            { scriptlet: 'toString', domains: ['*'] },
            null,
            { scriptlet: 'a', domains: ['*'] },
        ],
        { a: () => calls.push('a') },
        'example.com',
    );
    assert.deepEqual(calls, ['a']);
});

test('a scriptlet that throws does not stop the others', () => {
    const calls = [];
    runRules(
        [
            { scriptlet: 'broken', domains: ['*'] },
            { scriptlet: 'a', domains: ['*'] },
        ],
        {
            broken: () => {
                throw new Error('broken');
            },
            a: () => calls.push('a'),
        },
        'example.com',
    );
    assert.deepEqual(calls, ['a']);
});

test('runRules ignores rules that are not an array', () => {
    const calls = [];
    runRules({ scriptlet: 'a', domains: ['*'] }, { a: () => calls.push('a') }, 'example.com');
    assert.deepEqual(calls, []);
});

test('the wrapped bundle runs matching rules in the top frame without leaving globals', () => {
    const bundle = buildBundle([testScriptlet]);
    const rules = [
        { scriptlet: 'recordCall', args: ['on site'], domains: ['nbcsports.com'] },
        { scriptlet: 'recordCall', args: ['everywhere'], domains: ['*'] },
    ];
    assert.deepEqual(runInPage(bundle, rules, { hostname: 'www.nbcsports.com' }), {
        calls: [['on site'], ['everywhere']],
        globals: [],
    });
    assert.deepEqual(runInPage(bundle, rules, { hostname: 'example.com' }).calls, [['everywhere']]);
});

test('the wrapped bundle does nothing in iframes', () => {
    const bundle = buildBundle([testScriptlet]);
    assert.deepEqual(runInPage(bundle, [{ scriptlet: 'recordCall', domains: ['*'] }], { hostname: 'example.com', framed: true }).calls, []);
});

test('the bundle runs nothing when injected without the wrapper', () => {
    const context = vm.createContext({ location: { hostname: 'example.com' }, calls: [] });
    context.window = context;
    context.top = context;
    vm.runInContext(buildBundle([testScriptlet]), context);
    assert.deepEqual(context.calls, []);
});

test('the committed bundle matches web-scriptlets/scriptlets', async () => {
    assert.equal(readFileSync(bundlePath, 'utf8'), buildBundle(await loadScriptlets(scriptletsDir)), 'run npm run build-web-scriptlets');
});

test('a scriptlet that would not parse fails the build', () => {
    assert.throws(() => buildBundle([{ name: 'broken', source: 'function broken() {' }]), SyntaxError);
});

test('scriptlet names are the camel-cased file names', () => {
    assert.equal(scriptletName('admiral-stub.mjs'), 'admiralStub');
    assert.equal(scriptletName('set-constant-v2.mjs'), 'setConstantV2');
});

test('a scriptlet file must export one function declaration named after the file', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'web-scriptlets-'));
    writeFileSync(join(dir, 'good-one.mjs'), 'export function goodOne() {}\n');
    assert.deepEqual(await loadScriptlets(dir), [{ name: 'goodOne', source: 'function goodOne() {}' }]);

    for (const [file, source] of [
        ['wrong-name.mjs', 'export function other() {}\n'],
        ['arrow-fn.mjs', 'export const arrowFn = () => {};\n'],
        ['two-exports.mjs', 'export function twoExports() {}\nexport const extra = 1;\n'],
    ]) {
        const badDir = mkdtempSync(join(tmpdir(), 'web-scriptlets-'));
        writeFileSync(join(badDir, file), source);
        await assert.rejects(loadScriptlets(badDir), new RegExp(file));
    }
});

test('a missing scriptlets folder builds an empty registry', async () => {
    assert.deepEqual(await loadScriptlets(join(tmpdir(), 'no-such-web-scriptlets')), []);
});

test('the version moves to today, with a suffix for further changes on the same day', () => {
    assert.equal(nextVersion('2026.12.7', '2026.12.8'), '2026.12.8');
    assert.equal(nextVersion('2026.12.8', '2026.12.8'), '2026.12.8.1');
    assert.equal(nextVersion('2026.12.8.1', '2026.12.8'), '2026.12.8.2');
    assert.equal(nextVersion('2026.12.80', '2026.12.8'), '2026.12.8');
});
