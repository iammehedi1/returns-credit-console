import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apply, exportRows, remaining, seed } from './project.mjs';

test('expired lines and cumulative quantity are rejected', () => {
  const state = seed();
  assert.throws(() => apply(state, 'authorize', { line: 'O-399 / 1', qty: 1 }), /30-day/);
  assert.throws(() => apply(state, 'authorize', { line: 'O-410 / 1', qty: 4 }), /remaining/);
  apply(state, 'authorize', { line: 'O-410 / 1', qty: 2, reason: 'Wrong size' });
  assert.equal(remaining(state, state.lines[0]), 1);
});
test('inspection guards single credit and export keeps original price', () => {
  const state = seed();
  apply(state, 'authorize', { line: 'O-410 / 1', qty: 2, reason: 'Wrong size' });
  const id = 'RMA-002';
  assert.throws(() => apply(state, 'credit', { id }), /inspected/);
  apply(state, 'inspect', { id, outcome: 'Restock' });
  state.lines[0].unit = 1;
  apply(state, 'credit', { id });
  assert.throws(() => apply(state, 'credit', { id }), /uncredited/);
  assert.equal(exportRows(state, { id }).rows[1][7], '53.00');
});

test('zero and negative return quantities cannot reserve an authorization', () => {
  const state = seed();
  for (const qty of [0, -1]) {
    assert.throws(() => apply(state, 'authorize', { line: 'O-410 / 1', qty, reason: 'Wrong size' }), /whole number/);
  }
  assert.equal(state.returns.length, 1);
});
