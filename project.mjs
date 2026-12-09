import { badge, button, cell, field, form, get, money, requireThat, select, serial, summary, table, whole } from './ui.mjs';

export const slug = 'returns-credit-console';
const demoDay = '2026-10-15';
const reasons = ['Wrong size', 'Arrived damaged', 'Changed mind'];
const outcomes = ['Restock', 'Write off'];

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

export function remaining(state, line) {
  return line.qty - state.returns.filter(item => item.line === line.id).reduce((sum, item) => sum + item.qty, 0);
}

export function eligible(line) {
  const days = (Date.parse(demoDay) - Date.parse(line.date)) / 86400000;
  return days >= 0 && days <= 30;
}

export function apply(state, action, input) {
  if (action === 'select-line') {
    const line = get(state.lines, input.id, 'order line');
    requireThat(eligible(line) && remaining(state, line) > 0, 'This line has no units eligible for return.');
    state.activeLine = line.id;
    return `Selected ${line.name}. Enter quantity and reason below.`;
  }

  if (action === 'authorize') {
    const line = get(state.lines, input.line, 'order line');
    requireThat(eligible(line), 'This order is outside the 30-day return window.');
    const qty = whole(input.qty, 'Return quantity');
    requireThat(qty <= remaining(state, line), 'Quantity exceeds the remaining returnable units.');
    requireThat(reasons.includes(input.reason), 'Choose a return reason.');
    const id = serial('RMA', state.next++);
    state.returns.unshift({ id, line: line.id, item: line.name, qty, unit: line.unit, reason: input.reason,
      outcome: '', status: 'Authorized', changed: demoDay });
    return `${id} authorized for ${qty} unit(s).`;
  }

  const item = get(state.returns, input.id, 'return authorization');
  if (action === 'inspect') {
    requireThat(item.status === 'Authorized', 'This return has already been inspected.');
    requireThat(outcomes.includes(input.outcome), 'Select the inspection result.');
    item.outcome = input.outcome;
    item.status = 'Inspected';
    item.changed = demoDay;
    return `${item.id} inspected. Credit can now be recorded.`;
  }
  requireThat(action === 'credit' && item.status === 'Inspected', 'Only an inspected, uncredited return can receive credit.');
  item.status = 'Credited';
  item.changed = demoDay;
  return `${item.id} credited for ${money(item.qty * item.unit)}.`;
}

export function view(state) {
  const active = state.returns.filter(item=>item.status!=='Credited');
  const exposure = active.reduce((sum,item)=>sum+item.qty*item.unit,0);
  const progress = ['Authorized','Inspected','Credited'];
  return `<div class="receipt"><header class="receipt-top"><div><h1>Customer returns</h1><p>Original purchases and their credits</p></div><time datetime="${demoDay}">${demoDay}</time></header>
    <section aria-labelledby="items-title" class="receipt-lines"><h2 id="items-title">Original sale lines</h2><p class="muted">Returns close 30 days after purchase.</p>
    <ul class="sold-lines">${state.lines.map(line=>`<li class="${eligible(line)?'':'expired'}"><div><strong>${cell(line.name)}</strong><small>${cell(line.id)} · ${cell(line.date)}</small></div>
      <div><strong>${money(line.unit)}</strong><small>Original unit price</small></div>
      <div><strong>${eligible(line)?remaining(state,line)+' of '+line.qty:'Window closed'}</strong><small>${eligible(line)?'Returnable units':'Outside the 30-day window'}</small>
      ${eligible(line)&&remaining(state,line)?button('select-line','Select line',line.id):''}</div></li>`).join('')}</ul>
    ${form('authorize',[select('line','Order line',state.lines.map(line=>[line.id,`${line.name} · ${eligible(line)?remaining(state,line)+' available':'expired'}`]),state.activeLine),
      field('qty','Quantity',{type:'number',min:1,value:1}),select('reason','Reason',reasons.map(value=>[value,value]))],'Authorize return')}</section>
    <section class="authorizations" aria-labelledby="auth-title"><header><h2 id="auth-title">Return authorizations</h2><span>${money(exposure)} open credit</span></header><p class="muted">Credit is recorded in this demo. No payment is sent.</p>
    ${state.returns.map(item=>`<article class="rma"><div class="ticket-header"><div><h3>${cell(item.id)}</h3><p>${cell(item.item)} · ${cell(item.reason)}</p></div>${badge(item.status)}</div>
      <ol aria-label="Return progress" class="return-progress">${progress.map((step,i)=>`<li class="${i<=progress.indexOf(item.status)?'finished':''}"${item.status===step?' aria-current="step"':''}>${step}</li>`).join('')}</ol>
      <div class="credit"><span>${item.qty} × ${money(item.unit)} original price${item.outcome?' · '+cell(item.outcome):''}</span><b>${money(item.qty*item.unit)}</b></div>
      <div class="return-action">${item.status==='Authorized'?form('inspect',[select('outcome','Condition',outcomes.map(value=>[value,value]))],'Inspect',item.id)
        :item.status==='Inspected'?button('credit','Issue credit',item.id,'primary'):button('export','Download CSV',item.id)}</div></article>`).join('')}
    </section></div>`;
}

export function exportRows(state, input) {
  const item = get(state.returns, input.id, 'return');
  return { name: item.id, rows: [['Return', 'Order line', 'Product', 'Units', 'Reason', 'Disposition', 'Status', 'Credit (USD)', 'Updated'],
    [item.id, item.line, item.item, item.qty, item.reason, item.outcome, item.status, (item.qty * item.unit / 100).toFixed(2), item.changed]] };
}
