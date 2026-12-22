// Run: node --test supabase/functions/_shared/tests/member-directories.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { getMemberDirectoryWebflowIds } from '../member-directories.ts';

const db = (subs, direct) => ({ from: (t) => ({ select: () => ({ eq: async () => (t === 'member_sub_directories' ? subs : direct) }) }) });
const sub = (id) => ({ sub_directories: { directories: { webflow_id: id } } });
const dir = (id) => ({ directories: { webflow_id: id } });

test('each directory is listed once, from both kinds of link', async () => {
  const r = await getMemberDirectoryWebflowIds(db({ data: [sub('design'), sub('craft'), sub('design')] }, { data: [dir('craft'), dir('screen')] }), 'x');
  assert.deepEqual(r, ['craft', 'design', 'screen']);
});

test('a member with no specialties gets an empty list, which clears the field', async () => {
  assert.deepEqual(await getMemberDirectoryWebflowIds(db({ data: [] }, { data: [] }), 'x'), []);
});

test('missing links are ignored', async () => {
  assert.deepEqual(await getMemberDirectoryWebflowIds(db({ data: [sub(null), { sub_directories: null }] }, { data: [] }), 'x'), []);
});

test('a failed lookup returns null so nothing is changed', async () => {
  const quiet = console.error; console.error = () => {};
  assert.equal(await getMemberDirectoryWebflowIds(db({ error: 'down' }, { data: [] }), 'x'), null);
  assert.equal(await getMemberDirectoryWebflowIds(db({ data: [sub('craft')] }, { error: 'down' }), 'x'), null);
  console.error = quiet;
});
