// What the directory pages in Webflow need to know about a member.
//
// directories: Webflow IDs of the main directories they appear in: the parent
//   of every sub-directory they chose, plus any directory they are linked to
//   directly. Each directory page lists members by this.
// filterTags: slugs of the sub-directories they chose, separated by spaces.
//   The filter buttons on those pages match cards by this.
//
// Returns null when either lookup fails, so a database hiccup leaves the
// member as they are instead of taking them off the site.

type Ref = { webflow_id?: string | null } | null;
type Row = { sub_directories?: { slug?: string | null; directories?: Ref } | null; directories?: Ref };
type Result = { data: Row[] | null; error: unknown };
type Db = { from(table: string): { select(cols: string): { eq(col: string, value: string): PromiseLike<Result> } } };

export interface MemberDirectoryFields {
  directories: string[];
  filterTags: string;
}

const uniqueSorted = (values: (string | null | undefined)[]) =>
  [...new Set(values.filter((v): v is string => !!v))].sort();

export async function getMemberDirectoryFields(db: unknown, memberId: string): Promise<MemberDirectoryFields | null> {
  const from = (table: string) => (db as Db).from(table);
  const [subs, direct] = await Promise.all([
    from('member_sub_directories').select('sub_directories(slug, directories(webflow_id))').eq('member_id', memberId),
    from('member_directories').select('directories(webflow_id)').eq('member_id', memberId),
  ]);
  if (subs.error || direct.error) {
    console.error('Error fetching member directories:', subs.error || direct.error);
    return null;
  }
  return {
    directories: uniqueSorted([
      ...(subs.data || []).map((r) => r.sub_directories?.directories?.webflow_id),
      ...(direct.data || []).map((r) => r.directories?.webflow_id),
    ]),
    filterTags: uniqueSorted((subs.data || []).map((r) => r.sub_directories?.slug)).join(' '),
  };
}

// The name shown on a member's card: their business name if they gave one.
// Cards are sorted by this, so stray spaces are removed.
export function getMemberDisplayName(member: { name?: string | null; business_name?: string | null }): string {
  const tidy = (s?: string | null) => (s || '').replace(/\s+/g, ' ').trim();
  return tidy(member.business_name) || tidy(member.name);
}
