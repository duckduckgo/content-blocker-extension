import assert from 'node:assert/strict';
import test from 'node:test';
import { dateVersion, nextVersion } from './version.mjs';

test('the version is the UTC date without leading zeros', () => {
    assert.equal(dateVersion(new Date('2026-01-05T23:59:59Z')), '2026.1.5');
});

test('the version moves to today, with a suffix for further changes on the same day', () => {
    assert.equal(nextVersion('2026.12.7', '2026.12.8'), '2026.12.8');
    assert.equal(nextVersion('2026.12.8', '2026.12.8'), '2026.12.8.1');
    assert.equal(nextVersion('2026.12.8.1', '2026.12.8'), '2026.12.8.2');
    assert.equal(nextVersion('2026.12.80', '2026.12.8'), '2026.12.8');
});
