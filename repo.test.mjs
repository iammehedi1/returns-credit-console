import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('package version matches the newest released changelog entry', () => {
  const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
  const changelog = readFileSync(new URL('./CHANGELOG.md', import.meta.url), 'utf8');
  const released = changelog.match(/^## (\d+\.\d+\.\d+)/m);
  assert.ok(released, 'CHANGELOG has a released version heading');
  assert.equal(pkg.version, released[1]);
});
