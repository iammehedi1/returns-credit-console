import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apply, credit, eligible, exportRows, remaining, seed, validate, view } from './project.mjs';
import { prng } from './prng.mjs';

const apron = { line: 'O-410 / 1', reason: 'Wrong size' };
const flow = (state, input, outcome) => {
  apply(state, 'authorize', input);
  const id = state.returns[0].id;
  if (outcome) apply(state, 'inspect', { id, outcome });
  return id;
};

test('expired lines and cumulative quantity are rejected', () => {
  const state = seed();
  assert.throws(() => apply(state, 'authorize', { line: 'O-399 / 1', qty: 1 }), /30-day/);
  assert.throws(() => apply(state, 'authorize', { line: 'O-410 / 1', qty: 4 }), /remaining/);
  apply(state, 'authorize', { ...apron, qty: 2 });
  assert.equal(remaining(state, state.lines[0]), 1);
});

test('the 30-day window includes day 30 and excludes day 31 and future-dated sales', () => {
  const line = { date: '2026-09-15' };
  assert.equal(eligible(line, '2026-10-15'), true); // day 30
  assert.equal(eligible(line, '2026-10-16'), false); // day 31
  assert.equal(eligible(line, '2026-09-15'), true); // same day
  assert.equal(eligible({ date: '2026-10-20' }, '2026-10-15'), false);
});

test('eligible rejects malformed and nonexistent calendar dates', () => {
  assert.equal(eligible({ date: '2026-02-30' }, '2026-03-02'), false);
  assert.equal(eligible({ date: '2026-03-02' }, '2026-02-30'), false);
  assert.equal(eligible({ date: '2026-04-31' }, '2026-05-01'), false);
  assert.equal(eligible({ date: '2026-09-15' }, ''), false);
});

test('view escapes quantity values instead of inserting them as markup', () => {
  const state = seed();
  state.lines[0].qty = '4"><img src=x onerror=alert(1)>';
  state.returns[0].qty = '<svg onload=alert(1)>';
  const html = view(state);
  assert.ok(!html.includes('<img src=x'));
  assert.ok(!html.includes('<svg onload'));
  assert.ok(html.includes('&lt;img src=x'));
  assert.ok(html.includes('&lt;svg onload'));
});

test('inspection guards single credit and export keeps original price', () => {
  const state = seed();
  const id = flow(state, { ...apron, qty: 2 });
  assert.throws(() => apply(state, 'credit', { id }), /inspected/);
  apply(state, 'inspect', { id, outcome: 'Restock' });
  state.lines[0].unit = 1;
  apply(state, 'credit', { id });
  assert.throws(() => apply(state, 'credit', { id }), /uncredited/);
  assert.throws(() => apply(state, 'inspect', { id, outcome: 'Restock' }), /already been inspected/);
  assert.deepEqual(exportRows(state, { id }).rows[1].slice(7, 10), ['53.00', '0.00', '53.00']);
});

test('change-of-mind returns to stock pay a 10% fee, rounded half-up once per return', () => {
  assert.deepEqual(credit({ qty: 1, unit: 2650, reason: 'Changed mind', outcome: 'Restock' }), { gross: 2650, fee: 265, net: 2385 });
  // 3 x $27.50 = $82.50; 10% = 825 cents exactly
  assert.deepEqual(credit({ qty: 3, unit: 2750, reason: 'Changed mind', outcome: 'Restock' }), { gross: 8250, fee: 825, net: 7425 });
  // $0.05 x 1 -> fee 0.5 cents rounds to 1 cent
  assert.equal(credit({ qty: 1, unit: 5, reason: 'Changed mind', outcome: 'Restock' }).fee, 1);
  // Written-off or damaged returns are not charged
  assert.equal(credit({ qty: 2, unit: 2650, reason: 'Changed mind', outcome: 'Write off' }).fee, 0);
  assert.equal(credit({ qty: 2, unit: 2650, reason: 'Arrived damaged', outcome: 'Restock' }).fee, 0);
});

test('a fee-bearing credit flows through the message, the open-credit total and the CSV', () => {
  const state = seed();
  const id = flow(state, { line: 'O-421 / 1', qty: 3, reason: 'Changed mind' }, 'Restock');
  assert.ok(view(state).includes('$74.25 open credit'));
  assert.match(apply(state, 'credit', { id }), /credited for \$74\.25/);
  assert.deepEqual(exportRows(state, { id }).rows[1].slice(7, 10), ['82.50', '8.25', '74.25']);
});

test('a rejected return pays nothing and releases its units', () => {
  const state = seed();
  const id = flow(state, { ...apron, qty: 3 }, 'Reject');
  assert.equal(state.returns[0].status, 'Rejected');
  assert.equal(remaining(state, state.lines[0]), 3);
  assert.throws(() => apply(state, 'credit', { id }), /uncredited/);
  assert.equal(credit(state.returns[0]).net, 0);
  assert.ok(view(state).includes('$0.00 open credit'));
  flow(state, { ...apron, qty: 3 }); // the released units can be authorized again
  assert.equal(remaining(state, state.lines[0]), 0);
});

test('bad input is rejected without reserving an authorization', () => {
  const state = seed();
  for (const qty of [0, -1, 1.5, '', 'x']) {
    assert.throws(() => apply(state, 'authorize', { ...apron, qty }), /whole number/);
  }
  assert.throws(() => apply(state, 'authorize', { ...apron, qty: 1, reason: 'Other' }), /reason/);
  assert.throws(() => apply(state, 'authorize', { line: 'O-999 / 1', qty: 1, reason: 'Wrong size' }), /order line/);
  assert.throws(() => apply(state, 'inspect', { id: 'RMA-001', outcome: 'Restock' }), /already been inspected/);
  assert.throws(() => apply(state, 'select-line', { id: 'O-399 / 1' }), /no units eligible/);
  assert.deepEqual(state, seed());
});

test('property: 300 random sessions never over-return a line or credit twice', () => {
  const reasons = ['Wrong size', 'Arrived damaged', 'Changed mind'];
  const outcomes = ['Restock', 'Write off', 'Reject'];
  for (let run = 1; run <= 300; run++) {
    const random = prng(run);
    const pick = list => list[Math.floor(random() * list.length)];
    const state = seed();
    let credited = 0;
    for (let step = 0; step < 30; step++) {
      const before = structuredClone(state);
      const kind = pick(['authorize', 'authorize', 'inspect', 'credit']);
      const input = kind === 'authorize'
        ? { line: pick(state.lines).id, qty: 1 + Math.floor(random() * 4), reason: pick(reasons) }
        : { id: pick(state.returns).id, outcome: pick(outcomes) };
      try {
        apply(state, kind, input);
        if (kind === 'credit') credited++;
      } catch {
        assert.deepEqual(state, before, `run ${run} step ${step}: failed ${kind} changed state`);
      }
    }
    for (const line of state.lines) {
      const r = remaining(state, line);
      assert.ok(r >= 0 && r <= line.qty, `run ${run}: ${line.id} remaining ${r}`);
    }
    assert.equal(state.returns.filter(item => item.status === 'Credited').length, credited + 1);
    for (const item of state.returns) {
      const c = credit(item);
      assert.ok(c.net >= 0 && c.net <= c.gross && c.fee === c.gross - c.net || item.outcome === 'Reject');
      assert.equal(item.unit, seed().lines.find(line => line.id === item.line).unit);
    }
  }
});

test('validation reports each invalid field and skips valid ones', () => {
  const state = seed();
  const errors = validate(state, 'authorize', { line: 'NOPE', qty: '0', reason: 'Other' });
  assert.deepEqual(errors.map(item => item.field), ['line', 'qty', 'reason']);
  assert.deepEqual(errors.map(item => item.message), [
    'Choose an available order line.',
    'Return quantity must be a whole number from 1 to 99999.',
    'Choose a return reason.',
  ]);
  assert.deepEqual(validate(state, 'authorize', { ...apron, qty: 1 }), []);
  apply(state, 'authorize', { ...apron, qty: 1 });
  assert.deepEqual(validate(state, 'inspect', { id: 'RMA-002', outcome: '' }), [{ field: 'outcome', message: 'Select the inspection result.' }]);
});
