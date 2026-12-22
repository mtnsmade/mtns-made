// The jobs page is a Webflow list, so what these calls send is what visitors see.
// Run: node --test supabase/functions/_shared/tests/opportunity-webflow.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { closingDateText, opportunityFields, publishOpportunity, unpublishOpportunity, deleteOpportunity } from '../opportunity-webflow.ts';

const listing = {
  id: 'row-1', name: 'Sample listing', slug: 'sample-listing', memberstack_id: null,
  organization: 'Example Co', description: 'Line one\n\nLine two', criteria: null, budget: null,
  opportunity_type: 'residency', is_remote: true, closing_date: '2026-09-05',
  opportunity_url: 'https://example.com/', created_at: '2026-08-01T01:02:03+00:00',
};
const contact = { name: 'Sam Example', webflowId: '' };

function fakeWebflow(answers) {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ method: init.method, path: url.split('/items')[1], body: init.body && JSON.parse(init.body) });
    const [status, body] = answers.shift();
    return new Response(status === 204 ? null : JSON.stringify(body ?? {}), { status });
  };
  return calls;
}

test('dates are written the way the page shows them', () => {
  assert.equal(closingDateText('2026-12-31'), '31 Dec 2026');
  assert.equal(closingDateText('2026-09-05'), '5 Sept 2026');
  assert.equal(closingDateText(null), '');
  assert.equal(closingDateText('soon'), '');
});

test('fields carry the label, link, remote flag and dates', () => {
  const f = opportunityFields(listing);
  assert.equal(f.type, 'Residency / Fellowship');
  assert.equal(f.link, 'https://example.com/');
  assert.equal(f.remote, true);
  assert.equal(f['closes-on'], '2026-09-05T00:00:00.000Z');
  assert.equal(f['posted-on'], '2026-08-01T01:02:03.000Z');
  assert.equal(opportunityFields({ ...listing, closing_date: null, opportunity_url: null })['closes-on'], null);
});

test('a new listing is created then published', async () => {
  const calls = fakeWebflow([[202, { id: 'wf-1' }], [202]]);
  assert.equal(await publishOpportunity('t', listing, contact), 'wf-1');
  assert.deepEqual(calls.map(c => c.method + ' ' + c.path), ['POST ', 'POST /publish']);
  assert.equal(calls[0].body.fieldData.slug, 'sample-listing');
});

test('an edited listing updates its own item and is published again', async () => {
  const calls = fakeWebflow([[200, { id: 'wf-1' }], [202]]);
  assert.equal(await publishOpportunity('t', { ...listing, webflow_id: 'wf-1' }, contact), 'wf-1');
  assert.deepEqual(calls.map(c => c.method + ' ' + c.path), ['PATCH /wf-1', 'POST /publish']);
  assert.equal(calls[0].body.isDraft, false);
  assert.ok(!('slug' in calls[0].body.fieldData));
});

test('if the old item was deleted, a new one is made', async () => {
  const calls = fakeWebflow([[404], [202, { id: 'wf-2' }], [202]]);
  assert.equal(await publishOpportunity('t', { ...listing, webflow_id: 'wf-1' }, contact), 'wf-2');
  assert.deepEqual(calls.map(c => c.method + ' ' + c.path), ['PATCH /wf-1', 'POST ', 'POST /publish']);
});

test('a failed save reports failure and does not publish', async () => {
  const calls = fakeWebflow([[500, { message: 'no' }]]);
  assert.equal(await publishOpportunity('t', { ...listing, webflow_id: 'wf-1' }, contact), null);
  assert.equal(calls.length, 1);
});

test('unpublish uses the bulk live address, and delete removes both copies', async () => {
  let calls = fakeWebflow([[204]]);
  assert.equal(await unpublishOpportunity('t', 'wf-1'), true);
  assert.deepEqual(calls[0], { method: 'DELETE', path: '/live', body: { items: [{ id: 'wf-1' }] } });
  calls = fakeWebflow([[404], [204]]);
  await deleteOpportunity('t', 'wf-1');
  assert.deepEqual(calls.map(c => c.method + ' ' + c.path), ['DELETE /live', 'DELETE /wf-1']);
});
