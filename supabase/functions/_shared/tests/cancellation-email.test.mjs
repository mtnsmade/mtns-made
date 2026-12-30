// Run with Node 22.18 or later: node --test supabase/functions/_shared/tests/cancellation-email.test.mjs
// Uses a stand-in for the database and email, so it sends nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCancellationConfirmation, confirmCancellation, formatEndDate, scheduledEndDate } from '../cancellation-email.ts';
import { ADD_ON_PLAN_IDS, MEMBERSTACK_PLAN_IDS } from '../memberstack.ts';

const now = new Date('2026-12-22T00:00:00Z');
const END = Date.parse('2027-02-19T14:00:00Z') / 1000; // 20 February in Sydney
const plan = (cancelAtDate, planId = MEMBERSTACK_PLAN_IDS.professional, status = 'ACTIVE') => ({ planId, status, payment: { cancelAtDate } });

function fakeDb() {
  const rows = new Map();
  const from = () => {
    let op, value; const f = [];
    const run = () => {
      const id = value?.memberstack_id ?? f.find((x) => x[1] === 'memberstack_id')?.[2];
      if (op === 'upsert') { if (rows.has(id)) return { data: [], error: null }; rows.set(id, value.ends_at); return { data: [{}], error: null }; }
      if (op === 'update') { if (!rows.has(id) || rows.get(id) === f.find((x) => x[0] === 'neq')[2]) return { data: [], error: null }; rows.set(id, value.ends_at); return { data: [{}], error: null }; }
      rows.delete(id); return { data: null, error: null };
    };
    const q = {
      upsert: (v) => (op = 'upsert', value = v, q), update: (v) => (op = 'update', value = v, q), delete: () => (op = 'delete', q),
      eq: (c, v) => (f.push(['eq', c, v]), q), neq: (c, v) => (f.push(['neq', c, v]), q), select: () => q,
      then: (ok, bad) => Promise.resolve().then(run).then(ok, bad),
    };
    return q;
  };
  return { rows, from };
}
const member = { memberstackId: 'mem_test', email: 'test@example.com', firstName: 'Sam' };
function setup(ok = true) {
  const db = fakeDb(), sent = [];
  const send = async (e) => (sent.push(e), { success: ok, error: ok ? undefined : 'no' });
  return { db, sent, go: (plans) => confirmCancellation(db, member, plans, send, now) };
}

test('end date is read only when the membership is really ending', () => {
  assert.equal(scheduledEndDate([plan(END)], now).getTime(), END * 1000);
  assert.equal(scheduledEndDate([plan(null)], now), null);
  assert.equal(scheduledEndDate([], now), null);
  assert.equal(scheduledEndDate([plan(END), plan(null, MEMBERSTACK_PLAN_IDS.emerging)], now), null);
  assert.equal(scheduledEndDate([plan(END), plan(null, [...ADD_ON_PLAN_IDS][0])], now).getTime(), END * 1000);
  assert.equal(scheduledEndDate([plan(END, undefined, 'CANCELED')], now), null);
  assert.equal(scheduledEndDate([plan(1)], now), null);
  assert.equal(scheduledEndDate([plan(END, 'pln_legacy')], now).getTime(), END * 1000);
});
test('date is shown in Sydney time', () => assert.equal(formatEndDate(new Date(END * 1000)), '20 February 2027'));
test('two copies of the same event send one email', async () => {
  const { sent, go } = setup();
  assert.deepEqual((await Promise.all([go([plan(END)]), go([plan(END)])])).sort(), ['already_sent', 'sent']);
  assert.equal(await go([plan(END)]), 'already_sent');
  assert.equal(sent.length, 1);
});
test('keeping the membership, then cancelling again, confirms again', async () => {
  const { sent, go } = setup();
  await go([plan(END)]); assert.equal(await go([plan(null)]), 'none'); assert.equal(await go([plan(END)]), 'sent');
  assert.equal(sent.length, 2);
});
test('a new end date is confirmed', async () => {
  const { sent, go } = setup();
  await go([plan(END)]); assert.equal(await go([plan(END + 86400)]), 'sent'); assert.equal(sent.length, 2);
});
test('a failed send is released so the next event can retry', async () => {
  const { db, go } = setup(false);
  assert.equal(await go([plan(END)]), 'failed'); assert.equal(db.rows.size, 0);
});
test('a database fault sends nothing and does not throw', async () => {
  const bad = { from: () => { throw new Error('down'); } };
  assert.equal(await confirmCancellation(bad, member, [plan(END)], () => assert.fail('sent'), now), 'failed');
});
test('names are escaped in the email', () => {
  const e = buildCancellationConfirmation('<b>Sam', new Date(END * 1000));
  assert.ok(!e.html.includes('<b>Sam') && e.html.includes('&lt;b&gt;Sam') && e.text.includes('20 February 2027'));
});
