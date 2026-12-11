/**
 * MTNS MADE - helpers for functions that act on a verified member's own items
 * (events, opportunities, projects, images). Nothing here trusts the request
 * for identity: callers pass the VerifiedMember from verifyMember().
 */

import type { VerifiedMember } from './auth.ts';

const SITE_URL = 'https://www.mtnsmade.com.au';

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, apikey, x-client-info, x-member-token, x-member-id',
};

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

/** A request the caller got wrong: becomes a 400 with the message. */
export class BadRequest extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BadRequest';
  }
}

export function text(v: unknown, max: number, required = false, label = 'field'): string | null {
  if (v === null || v === undefined || v === '') {
    if (required) throw new BadRequest(`${label} is required`);
    return null;
  }
  if (typeof v !== 'string') throw new BadRequest(`${label} must be text`);
  const s = v.trim().slice(0, max);
  if (!s && required) throw new BadRequest(`${label} is required`);
  return s || null;
}

export function uuid(v: unknown, label = 'id'): string | null {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)) {
    throw new BadRequest(`${label} is not valid`);
  }
  return v.toLowerCase();
}

export function uuidList(v: unknown, max = 200): string[] {
  if (v === null || v === undefined) return [];
  if (!Array.isArray(v)) throw new BadRequest('list expected');
  return [...new Set(v.slice(0, max).map((x) => uuid(x) as string).filter(Boolean))];
}

export function httpUrl(v: unknown, label = 'link'): string | null {
  const s = text(v, 2000, false, label);
  if (!s) return null;
  try {
    const u = new URL(s);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error('scheme');
    return u.toString();
  } catch {
    throw new BadRequest(`${label} is not a valid web address`);
  }
}

export function isoDate(v: unknown, label = 'date', withTime = true): string | null {
  const s = text(v, 40, false, label);
  if (!s) return null;
  const d = new Date(s);
  if (isNaN(d.getTime())) throw new BadRequest(`${label} is not a valid date`);
  return withTime ? d.toISOString() : d.toISOString().slice(0, 10);
}

export function slugBase(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').substring(0, 100) || 'item';
}

// deno-lint-ignore no-explicit-any
export async function uniqueSlug(supabase: any, table: string, name: string): Promise<string> {
  const base = slugBase(name);
  const { data: existing } = await supabase.from(table).select('slug').eq('slug', base).maybeSingle();
  if (!existing) return base;
  const { data: similar } = await supabase.from(table).select('slug').like('slug', `${base}-%`);
  const taken = new Set<string>((similar || []).map((r: { slug: string }) => r.slug));
  taken.add(base);
  let n = 2;
  while (taken.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

/** Public URL prefix of a member's own folder in a storage bucket. */
export function ownImagePrefix(supabaseUrl: string, bucket: string, memberId: string): string {
  return `${supabaseUrl}/storage/v1/object/public/${bucket}/${memberId}/`;
}

/**
 * An image URL a member may save on their item: empty, unchanged from what the
 * row already holds, or inside their own folder of the bucket.
 */
export function ownImageUrl(
  v: unknown,
  supabaseUrl: string,
  bucket: string,
  memberId: string,
  current: string | null = null,
): string | null {
  const s = text(v, 2000, false, 'image');
  if (!s) return null;
  if (current && s === current) return s;
  if (!s.startsWith(ownImagePrefix(supabaseUrl, bucket, memberId))) {
    throw new BadRequest('image must be one you uploaded');
  }
  return s;
}

/** Same rule as the member-self caller: record an activity row for the verified member. */
// deno-lint-ignore no-explicit-any
export async function recordActivity(supabase: any, member: VerifiedMember, activityType: string, entity?: { type: 'project' | 'event' | 'opportunity'; id: string; name: string; slug?: string | null }): Promise<void> {
  try {
    const { data: m } = await supabase
      .from('members')
      .select('id, slug, webflow_id')
      .eq('memberstack_id', member.id)
      .maybeSingle();
    const descriptions: Record<string, (n?: string) => string> = {
      project_create: (n) => (n ? `added the project '${n}'` : 'added a new project'),
      project_update: (n) => (n ? `updated the project '${n}'` : 'updated a project'),
      project_delete: (n) => (n ? `removed the project '${n}'` : 'removed a project'),
      event_submit: (n) => (n ? `submitted an event '${n}'` : 'submitted a new event'),
      event_update: (n) => (n ? `updated the event '${n}'` : 'updated an event'),
      event_delete: (n) => (n ? `removed the event '${n}'` : 'removed an event'),
    };
    const describe = descriptions[activityType];
    if (!describe) return;
    const entityUrl = entity?.slug
      ? entity.type === 'project' ? `${SITE_URL}/projects/${entity.slug}` : entity.type === 'event' ? `${SITE_URL}/event/${entity.slug}` : null
      : null;
    await supabase.from('activity_log').insert({
      member_id: m?.id || null,
      memberstack_id: member.id,
      activity_type: activityType,
      description: describe(entity?.name),
      entity_type: entity && entity.type !== 'opportunity' ? entity.type : null,
      entity_id: entity?.id || null,
      entity_name: entity?.name || null,
      member_webflow_url: m?.slug && m?.webflow_id ? `${SITE_URL}/members/${m.slug}` : null,
      entity_webflow_url: entityUrl,
    });
  } catch (err) {
    console.warn('recordActivity failed:', err instanceof Error ? err.message : err);
  }
}

/** Tell the admins about a submission. Internal call: notify-* accept internal callers only. */
export async function notifyAdmins(supabaseUrl: string, fn: 'notify-event-submission' | 'notify-opportunity-submission', payload: Record<string, unknown>): Promise<void> {
  try {
    const secret = Deno.env.get('INTERNAL_FN_SECRET') || '';
    if (!secret) return;
    await fetch(`${supabaseUrl}/functions/v1/${fn}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-internal-secret': secret },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    console.warn('notifyAdmins failed:', err instanceof Error ? err.message : err);
  }
}

export function memberDisplayName(member: VerifiedMember): string {
  const first = member.customFields?.['first-name'];
  const last = member.customFields?.['last-name'];
  if (typeof first === 'string' && first) return `${first} ${typeof last === 'string' ? last : ''}`.trim();
  return member.email || 'Unknown Member';
}
