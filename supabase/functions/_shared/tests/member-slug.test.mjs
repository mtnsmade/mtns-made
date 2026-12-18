// Member page addresses must always be lowercase: Webflow lowercases a slug
// with capitals on the next save, which breaks the old address.
// Run: node --test supabase/functions/_shared/tests/member-slug.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMemberSlug, findAvailableMemberSlug } from '../memberstack.ts';

test('capitals and spaces become a lowercase address', () => {
  assert.equal(normalizeMemberSlug('Jane-Example'), 'jane-example');
  assert.equal(normalizeMemberSlug('  No. 9 Sample St '), 'no-9-sample-st');
  assert.equal(normalizeMemberSlug('The-Example-Bookshop'), 'the-example-bookshop');
});

test('an address that is already fine is unchanged', () => {
  assert.equal(normalizeMemberSlug('example-studio'), 'example-studio');
});

function db(taken) {
  return { from: () => ({ select: () => ({ eq: (_c, v) => ({ maybeSingle: async () => ({ data: taken.includes(v) ? { slug: v } : null }) }) }) }) };
}

test('findAvailableMemberSlug lowercases before checking for clashes', async () => {
  assert.equal(await findAvailableMemberSlug(db([]), 'Jane-Smith'), 'jane-smith');
  assert.equal(await findAvailableMemberSlug(db(['jane-smith']), 'Jane-Smith'), 'jane-smith-2');
});
