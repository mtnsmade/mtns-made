// Webflow IDs of the main directories a member appears in: the parent of every
// sub-directory they chose, plus any directory they are linked to directly.
// The directory pages in Webflow filter their member lists on this.
//
// Returns null when either lookup fails, so a database hiccup leaves the
// member's directories as they are instead of taking them off the site.

type Row = Record<string, { webflow_id?: string | null; directories?: { webflow_id?: string | null } | null } | null>;
type Result = { data: Row[] | null; error: unknown };
type Db = { from(table: string): { select(cols: string): { eq(col: string, value: string): PromiseLike<Result> } } };

export async function getMemberDirectoryWebflowIds(db: unknown, memberId: string): Promise<string[] | null> {
  const from = (table: string) => (db as Db).from(table);
  const [subs, direct] = await Promise.all([
    from('member_sub_directories').select('sub_directories(directories(webflow_id))').eq('member_id', memberId),
    from('member_directories').select('directories(webflow_id)').eq('member_id', memberId),
  ]);
  if (subs.error || direct.error) {
    console.error('Error fetching member directories:', subs.error || direct.error);
    return null;
  }
  const ids = [
    ...(subs.data || []).map((r) => r.sub_directories?.directories?.webflow_id),
    ...(direct.data || []).map((r) => r.directories?.webflow_id),
  ].filter((id): id is string => !!id);
  return [...new Set(ids)].sort();
}
