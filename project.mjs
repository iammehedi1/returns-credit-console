import { badge, button, cell, field, form, get, money, requireThat, select, serial, summary, table, whole } from './ui.mjs';

export const slug = 'returns-credit-console';
const demoDay = '2026-10-15';
const reasons = ['Wrong size', 'Arrived damaged', 'Changed mind'];
const outcomes = ['Restock', 'Write off', 'Reject'];
export const returnWindowDays = 30;
export const restockingFeeRate = 0.1; // charged only when a change-of-mind return goes back to stock

export function seed() {
  return {
    lines: [
      { id: 'O-410 / 1', name: 'Linen apron', date: '2026-10-03', qty: 4, unit: 2650 },
      { id: 'O-410 / 2', name: 'Tea towel pair', date: '2026-10-03', qty: 2, unit: 1800 },
      { id: 'O-399 / 1', name: 'Stoneware cup', date: '2026-09-01', qty: 3, unit: 2400 },
      { id: 'O-421 / 1', name: 'Canvas tote', date: '2026-10-08', qty: 3, unit: 2750 },
    ],
    returns: [{ id: 'RMA-001', line: 'O-410 / 1', item: 'Linen apron', qty: 1, unit: 2650, reason: 'Wrong size',
      outcome: 'Restock', status: 'Credited', changed: '2026-10-12' }],
    next: 2,
  };
}

// Rejected returns give their units back to the line; every other status keeps them reserved.
export function remaining(state, line) {
  return line.qty - state.returns.filter(item => item.line === line.id && item.status !== 'Rejected').reduce((sum, item) => sum + item.qty, 0);
}

function dayStart(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const ms = Date.parse(value);
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== value) return NaN;
  return ms;
}

export function eligible(line, today = demoDay) {
  const days = (dayStart(today) - dayStart(line.date)) / 86400000;
  return days >= 0 && days <= returnWindowDays;
}

// Credit in integer cents. The fee is rounded half-up to the cent once per return, not per unit.
export function credit(item) {
  const gross = item.qty * item.unit;
  if (item.outcome === 'Reject') return { gross, fee: 0, net: 0 };
  const fee = item.reason === 'Changed mind' && item.outcome === 'Restock' ? Math.round(gross * restockingFeeRate) : 0;
  return { gross, fee, net: gross - fee };
}

export function validate(state, action, input) {
  const errors = [];
  const lookup = (field, read) => {
    try {
      return read();
    } catch (error) {
      errors.push({ field, message: error.message });
      return null;
    }
  };

  if (action === 'select-line') {
    const line = lookup(null, () => get(state.lines, input.id, 'order line'));
    if (line && !(eligible(line) && remaining(state, line) > 0)) errors.push({ message: 'This line has no units eligible for return.' });
    return errors;
  }

  if (action === 'authorize') {
    const line = lookup('line', () => get(state.lines, input.line, 'order line'));
    if (line && !eligible(line)) errors.push({ field: 'line', message: 'This order is outside the 30-day return window.' });
    let qty = null;
    try {
      qty = whole(input.qty, 'Return quantity');
    } catch (error) {
      errors.push({ field: 'qty', message: error.message });
    }
    if (qty !== null && line && qty > remaining(state, line)) errors.push({ field: 'qty', message: 'Quantity exceeds the remaining returnable units.' });
    if (!reasons.includes(input.reason)) errors.push({ field: 'reason', message: 'Choose a return reason.' });
    return errors;
  }

  const item = lookup(null, () => get(state.returns, input.id, 'return authorization'));
  if (!item) return errors;
  if (action === 'inspect') {
    if (item.status !== 'Authorized') errors.push({ message: 'This return has already been inspected.' });
    if (!outcomes.includes(input.outcome)) errors.push({ field: 'outcome', message: 'Select the inspection result.' });
    return errors;
  }
  if (!(action === 'credit' && item.status === 'Inspected')) errors.push({ message: 'Only an inspected, uncredited return can receive credit.' });
  return errors;
}

export function apply(state, action, input) {
  const [problem] = validate(state, action, input);
  requireThat(!problem, problem?.message);

  if (action === 'select-line') {
    const line = get(state.lines, input.id, 'order line');
    state.activeLine = line.id;
    return `Selected ${line.name}. Enter quantity and reason below.`;
  }

  if (action === 'authorize') {
    const line = get(state.lines, input.line, 'order line');
    const qty = whole(input.qty, 'Return quantity');
    const id = serial('RMA', state.next++);
    state.returns.unshift({ id, line: line.id, item: line.name, qty, unit: line.unit, reason: input.reason,
      outcome: '', status: 'Authorized', changed: demoDay });
    return `${id} authorized for ${qty} ${qty === 1 ? 'unit' : 'units'}.`;
  }

  const item = get(state.returns, input.id, 'return authorization');
  if (action === 'inspect') {
    item.outcome = input.outcome;
    item.status = input.outcome === 'Reject' ? 'Rejected' : 'Inspected';
    item.changed = demoDay;
    return item.status === 'Rejected' ? `${item.id} rejected at inspection. No credit is due and ${item.qty} ${item.qty === 1 ? 'unit is' : 'units are'} returnable again.`
      : `${item.id} inspected. Credit of ${money(credit(item).net)} can now be recorded.`;
  }
  item.status = 'Credited';
  item.changed = demoDay;
  return `${item.id} credited for ${money(credit(item).net)}.`;
}

export function view(state) {
  const active = state.returns.filter(item=>item.status==='Authorized'||item.status==='Inspected');
  const exposure = active.reduce((sum,item)=>sum+credit(item).net,0);
  const progress = ['Authorized','Inspected','Credited'];
  return `<div class="receipt"><header class="receipt-top"><div><h1>Customer returns</h1><p>Original purchases and their credits</p></div><time datetime="${demoDay}">${demoDay}</time></header>
    <section aria-labelledby="items-title" class="receipt-lines"><h2 id="items-title">Original sale lines</h2><p class="muted">Returns close 30 days after purchase.</p>
    <ul class="sold-lines">${state.lines.map(line=>`<li class="${eligible(line)?'':'expired'}"><div><strong>${cell(line.name)}</strong><small>${cell(line.id)} · ${cell(line.date)}</small></div>
      <div><strong>${money(line.unit)}</strong><small>Original unit price</small></div>
      <div><strong>${eligible(line)?cell(remaining(state,line))+' of '+cell(line.qty):'Window closed'}</strong><small>${eligible(line)?'Returnable units':'Outside the 30-day window'}</small>
      ${eligible(line)&&remaining(state,line)?button('select-line','Select line',line.id):''}</div></li>`).join('')}</ul>
    ${form('authorize',[select('line','Order line',state.lines.map(line=>[line.id,`${line.name} · ${eligible(line)?remaining(state,line)+' available':'expired'}`]),state.activeLine),
      field('qty','Quantity',{type:'number',min:1,value:1}),select('reason','Reason',reasons.map(value=>[value,value]))],'Authorize return')}</section>
    <section class="authorizations" aria-labelledby="auth-title"><header><h2 id="auth-title">Return authorizations</h2><span>${money(exposure)} open credit</span></header><p class="muted">Credit is recorded in this demo. No payment is sent. Change-of-mind returns that go back to stock carry a ${restockingFeeRate*100}% restocking fee.</p>
    ${state.returns.map(item=>`<article class="rma"><div class="ticket-header"><div><h3>${cell(item.id)}</h3><p>${cell(item.item)} · ${cell(item.reason)}</p></div>${badge(item.status)}</div>
      <ol aria-label="Return progress" class="return-progress">${(item.status==='Rejected'?['Authorized','Rejected']:progress).map((step,i,steps)=>`<li class="${i<=steps.indexOf(item.status)?'finished':''}"${item.status===step?' aria-current="step"':''}>${step}</li>`).join('')}</ol>
      <div class="credit"><span>${cell(item.qty)} × ${money(item.unit)} original price${item.outcome?' · '+cell(item.outcome):''}${credit(item).fee?` · ${money(credit(item).fee)} restocking fee`:''}</span><b>${item.status==='Rejected'?'No credit':money(credit(item).net)}</b></div>
      <div class="return-action">${item.status==='Authorized'?form('inspect',[select('outcome','Condition',outcomes.map(value=>[value,value]))],'Inspect',item.id)
        :item.status==='Inspected'?button('credit','Issue credit',item.id,'primary'):button('export','Download CSV',item.id)}</div></article>`).join('')}
    </section></div>`;
}

export function exportRows(state, input) {
  const item = get(state.returns, input.id, 'return');
  const { gross, fee, net } = credit(item);
  const usd = cents => (cents / 100).toFixed(2);
  return { name: item.id, rows: [['Return', 'Order line', 'Product', 'Units', 'Reason', 'Disposition', 'Status', 'Gross (USD)', 'Restocking fee (USD)', 'Credit (USD)', 'Updated'],
    [item.id, item.line, item.item, item.qty, item.reason, item.outcome, item.status, usd(gross), usd(fee), usd(net), item.changed]] };
}
