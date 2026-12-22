/**
 * MTNS MADE - keeps the Webflow "Jobs & Opportunities" items in step with the
 * opportunities table.
 *
 * The jobs page is a Collection List built in Webflow, so a listing shows
 * exactly when its Webflow item is published:
 *   approve          -> publishOpportunity (creates, or updates and republishes)
 *   member edits it  -> unpublishOpportunity (off the page until approved again)
 *   reject or delete -> deleteOpportunity
 */

const COLLECTION_ID = '64a9f30abaf5ea96e9180239';
const API = `https://api.webflow.com/v2/collections/${COLLECTION_ID}/items`;

export const OPPORTUNITY_LABELS: Record<string, string> = {
  'job':              'Job / Employment',
  'commission':       'Commission',
  'collaboration':    'Collaboration',
  'call-for-entries': 'Call for Entries',
  'residency':        'Residency / Fellowship',
  'volunteer':        'Volunteer',
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'June', 'July', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec'];

/** '2026-12-31' -> '31 Dec 2026'. Anything that is not a date gives ''. */
export function closingDateText(date: unknown): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(date || ''));
  const month = m ? MONTHS[Number(m[2]) - 1] : undefined;
  return m && month ? `${Number(m[3])} ${month} ${m[1]}` : '';
}

/** The Webflow fields that come from the listing itself. */
export function opportunityFields(opp: Record<string, unknown>): Record<string, unknown> {
  const closing = closingDateText(opp.closing_date);
  return {
    'name': opp.name,
    'item-id': opp.id,
    'memberstack-id': opp.memberstack_id || '',
    'application-email-address': opp.member_contact_email || '',
    'company': opp.organization || '',
    'summary': opp.description || '',
    'criteria': opp.criteria || '',
    'budget-guide': opp.budget || '',
    'type': OPPORTUNITY_LABELS[opp.opportunity_type as string] || '',
    'link': opp.opportunity_url || null,
    'remote': opp.is_remote === true,
    'closing-date': closing,
    'closes-on': closing ? `${String(opp.closing_date).slice(0, 10)}T00:00:00.000Z` : null,
    'posted-on': opp.created_at ? new Date(opp.created_at as string).toISOString() : null,
  };
}

function call(token: string, method: string, path: string, body?: unknown): Promise<Response> {
  return fetch(`${API}${path}`, {
    method,
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
      'accept': 'application/json',
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

/**
 * Creates the item, or updates the one already there, then publishes it.
 * Returns the Webflow item id, or null if the listing did not go live.
 */
export async function publishOpportunity(
  token: string,
  opp: Record<string, unknown>,
  contact: { name: string; webflowId: string },
): Promise<string | null> {
  if (!token) {
    console.warn('WEBFLOW_API_TOKEN not set, skipping Webflow sync');
    return null;
  }
  const fieldData = {
    ...opportunityFields(opp),
    'contact-name': contact.name || '',
    'member-webflow-id': contact.webflowId || '',
  };

  let res: Response | null = null;
  if (opp.webflow_id) {
    res = await call(token, 'PATCH', `/${opp.webflow_id}`, { fieldData, isDraft: false, isArchived: false });
    if (res.status === 404) {
      console.warn('Webflow item no longer exists, creating it again:', opp.webflow_id);
      res = null;
    }
  }
  if (!res) {
    res = await call(token, 'POST', '', { fieldData: { ...fieldData, slug: opp.slug }, isDraft: false, isArchived: false });
  }
  if (!res.ok) {
    console.error('Webflow save item error:', res.status, await res.text());
    return null;
  }
  const { id } = await res.json();

  const published = await call(token, 'POST', '/publish', { itemIds: [id] });
  if (!published.ok) {
    // Not fatal: the item is saved, and goes live with the next site publish.
    console.warn('Webflow publish item warning:', published.status, await published.text());
  }
  return id;
}

/** Takes a listing off the live page and keeps the item as a draft. Never throws. */
export async function unpublishOpportunity(token: string, webflowId: string): Promise<boolean> {
  try {
    // The per-item address answers 404 for items that are live, so use the bulk one.
    const res = await call(token, 'DELETE', '/live', { items: [{ id: webflowId }] });
    if (res.ok || res.status === 404) return true;
    console.warn('Webflow unpublish item warning:', res.status, await res.text());
  } catch (err) {
    console.warn('Webflow unpublish item error (non-fatal):', err);
  }
  return false;
}

/** Takes a listing off the live page and deletes the item. Never throws. */
export async function deleteOpportunity(token: string, webflowId: string): Promise<void> {
  // Live copy first: deleting only the item can leave the published copy showing.
  await unpublishOpportunity(token, webflowId);
  try {
    const res = await call(token, 'DELETE', `/${webflowId}`);
    if (!res.ok && res.status !== 404) console.warn('Webflow delete item warning:', res.status, await res.text());
  } catch (err) {
    console.warn('Webflow delete item error (non-fatal):', err);
  }
}
