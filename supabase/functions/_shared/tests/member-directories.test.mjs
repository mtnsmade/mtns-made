// Run: node --test supabase/functions/_shared/tests/member-directories.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { getMemberDirectoryFields, getMemberDisplayName } from '../member-directories.ts';

const db = (subs, direct) => ({ from: (t) => ({ select: () => ({ eq: async () => (t === 'member_sub_directories' ? subs : direct) }) }) });
const sub = (id, slug) => ({ sub_directories: { slug, directories: { webflow_id: id } } });
const dir = (id) => ({ directories: { webflow_id: id } });

test('each directory is listed once, from both kinds of link', async () => {
  const r = await getMemberDirectoryFields(db({ data: [sub('design', 'ui'), sub('craft', 'wood'), sub('design', 'logos')] }, { data: [dir('craft'), dir('screen')] }), 'x');
  assert.deepEqual(r, { directories: ['craft', 'design', 'screen'], filterTags: 'logos ui wood' });
});

test('a member with no specialties gets empty values, which clear the fields', async () => {
  assert.deepEqual(await getMemberDirectoryFields(db({ data: [] }, { data: [] }), 'x'), { directories: [], filterTags: '' });
});

test('missing links are ignored', async () => {
  assert.deepEqual(await getMemberDirectoryFields(db({ data: [sub(null, null), { sub_directories: null }] }, { data: [] }), 'x'), { directories: [], filterTags: '' });
});

test('a failed lookup returns null so nothing is changed', async () => {
  const quiet = console.error; console.error = () => {};
  assert.equal(await getMemberDirectoryFields(db({ error: 'down' }, { data: [] }), 'x'), null);
  assert.equal(await getMemberDirectoryFields(db({ data: [sub('craft', 'wood')] }, { error: 'down' }), 'x'), null);
  console.error = quiet;
});

test('the card shows the business name, or the person when there is none', () => {
  assert.equal(getMemberDisplayName({ name: 'Jo Example', business_name: 'Example  Studio ' }), 'Example Studio');
  assert.equal(getMemberDisplayName({ name: ' Jo  Example', business_name: '  ' }), 'Jo Example');
  assert.equal(getMemberDisplayName({ name: 'Jo Example', business_name: null }), 'Jo Example');
});
