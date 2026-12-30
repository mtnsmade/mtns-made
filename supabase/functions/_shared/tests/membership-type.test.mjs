// Run with Node 22.18 or later: node --test supabase/functions/_shared/tests/membership-type.test.mjs
// Uses a stand-in for the database, so it needs no keys and changes nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveMembershipTypeId, MEMBERSTACK_PLAN_IDS, ADD_ON_PLAN_IDS } from '../memberstack.ts';

const types = [
  ['emerging', 'Emerging'], ['professional', 'Professional'], ['not-for-profit', 'Not For Profit'],
  ['small-business', 'Small Business'], ['large-business', 'Large Business'],
  ['spaces-suppliers', 'Spaces / Suppliers'], ['partner', 'Partner'],
].map(([slug, name]) => ({ id: slug, slug, name }));

const db = {
  from: () => {
    const filters = [];
    const q = {
      select: () => q,
      eq: (col, v) => (filters.push((t) => t[col] === v), q),
      ilike: (col, v) => (filters.push((t) => t[col].toLowerCase() === v.toLowerCase()), q),
      maybeSingle: async () => ({ data: types.find((t) => filters.every((f) => f(t))) || null, error: null }),
    };
    return q;
  },
};
const plan = (planId, planName, status = 'ACTIVE') => ({ planId, planName, status });
const resolve = (planConnections, field) =>
  resolveMembershipTypeId(db, { planConnections, customFields: { 'membership-type': field } });
const addOn = () => plan([...ADD_ON_PLAN_IDS][0], 'Brand Kit Access');
const legacy = () => plan('pln_mtns-made-membership-0f10x01hy', 'MTNS MADE Membership');

test('every tier plan gives its own type, even with a stale custom field', async () => {
  for (const [slug, id] of Object.entries(MEMBERSTACK_PLAN_IDS)) {
    assert.equal(await resolve([plan(id, 'any name')], 'partner'), slug);
  }
});
test('an add-on listed first does not decide the type', async () => {
  assert.equal(await resolve([addOn(), plan(MEMBERSTACK_PLAN_IDS.professional, 'Professional')], 'emerging'), 'professional');
});
test('a cancelled tier plan is ignored', async () => {
  assert.equal(await resolve([plan(MEMBERSTACK_PLAN_IDS.emerging, 'Emerging', 'CANCELED'),
    plan(MEMBERSTACK_PLAN_IDS['small-business'], 'Small Business')], 'emerging'), 'small-business');
});
test('a trial counts as active', async () => {
  assert.equal(await resolve([plan(MEMBERSTACK_PLAN_IDS.emerging, 'Emerging', 'TRIALING')], ''), 'emerging');
});
test('the legacy plan still uses the custom field', async () => {
  assert.equal(await resolve([legacy()], 'professional'), 'professional');
});
test('an unknown plan ID still matches by name', async () => {
  assert.equal(await resolve([plan('pln_new', 'Professional')], 'emerging'), 'professional');
});
test('nothing to go on gives null, so the stored type is left alone', async () => {
  assert.equal(await resolve([legacy()], ''), null);
  assert.equal(await resolve([], undefined), null);
  assert.equal(await resolveMembershipTypeId(db, {}), null);
});
