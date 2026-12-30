/**
 * MTNS MADE - Admin Data
 *
 * Member reads and writes for the admin dashboard. Every call needs a staff
 * login: the caller's Memberstack token (X-Member-Token) must belong to a
 * member with an active admin plan. Each action is a fixed query; the request
 * only supplies values (ids, a search term), never columns or tables.
 *
 * POST { action, ...params }
 */

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { verifyStaff, authErrorResponse } from '../_shared/auth.ts';
import { slugBase } from '../_shared/owner.ts';
import { sendEmail, FROM_SUPPORT } from '../_shared/gmail.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, apikey, x-client-info, x-member-token',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function idList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v) => typeof v === 'string' && v.length > 0 && v.length < 100).slice(0, 500);
}

function oneId(value: unknown): string {
  return typeof value === 'string' && value.length > 0 && value.length < 100 ? value : '';
}


const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SCREENSHOT_BUCKET = 'support-screenshots';
const SCREENSHOT_EXT = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'heic', 'heif']);
const TASK_STATUSES = new Set(['not_started', 'in_progress', 'feedback_needed', 'complete', 'stalled']);
const OPPORTUNITY_TYPES = new Set(['job', 'commission', 'collaboration', 'call-for-entries', 'residency', 'volunteer']);

function uuidOrEmpty(value: unknown): string {
  return typeof value === 'string' && UUID_RE.test(value) ? value.toLowerCase() : '';
}

function str(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const v = value.trim().slice(0, max);
  return v || null;
}

/** Fields staff may set on a support task (never id, source or timestamps). */
function taskFields(input: unknown, partial: boolean): Record<string, unknown> {
  const f = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  const textFields: [string, number][] = [
    ['category', 100], ['title', 300], ['description', 10000], ['notes', 10000],
    ['member_note', 10000], ['member_name', 200], ['member_profile_url', 500],
  ];
  for (const [k, max] of textFields) if (!partial || k in f) out[k] = str(f[k], max);
  if (!partial || 'status' in f) {
    const status = typeof f.status === 'string' ? f.status : 'not_started';
    if (!TASK_STATUSES.has(status)) throw new Error('invalid status');
    out.status = status;
  }
  if (!partial || 'hours' in f) {
    const hours = f.hours === null || f.hours === '' || f.hours === undefined ? null : Number(f.hours);
    if (hours !== null && (!Number.isFinite(hours) || hours < 0 || hours > 1000)) throw new Error('invalid hours');
    out.hours = hours;
  }
  if (!partial || 'member_id' in f) out.member_id = uuidOrEmpty(f.member_id) || null;
  return out;
}

/** The storage path of a stored screenshot address (full address or bare path). */
function screenshotPath(stored: string): string {
  const marker = `/${SCREENSHOT_BUCKET}/`;
  const at = stored.indexOf(marker);
  return at >= 0 ? stored.slice(at + marker.length) : stored;
}

/**
 * Remove a ticket's screenshots: everything in its folder, plus any comment
 * image stored elsewhere. Failures are logged and do not stop the delete.
 */
// deno-lint-ignore no-explicit-any
async function removeTicketScreenshots(supabase: any, taskId: string): Promise<void> {
  const paths = new Set<string>();
  const { data: files } = await supabase.storage.from(SCREENSHOT_BUCKET).list(taskId, { limit: 1000 });
  for (const f of files || []) paths.add(`${taskId}/${f.name}`);
  const { data: comments } = await supabase
    .from('support_task_comments')
    .select('image_url')
    .eq('task_id', taskId)
    .not('image_url', 'is', null);
  for (const c of comments || []) paths.add(screenshotPath(c.image_url));
  if (paths.size === 0) return;
  const { error } = await supabase.storage.from(SCREENSHOT_BUCKET).remove([...paths]);
  if (error) console.error('admin-data: could not remove ticket screenshots:', taskId, error);
}

/** Screenshots live in a private bucket: turn a stored address into a short-lived signed one. */
// deno-lint-ignore no-explicit-any
async function signScreenshot(supabase: any, stored: string | null): Promise<string | null> {
  if (!stored) return null;
  const { data } = await supabase.storage.from(SCREENSHOT_BUCKET).createSignedUrl(screenshotPath(stored), 3600);
  return data?.signedUrl || null;
}

// deno-lint-ignore no-explicit-any
async function withSignedComments(supabase: any, tasks: any[]): Promise<any[]> {
  for (const t of tasks) {
    for (const c of t.support_task_comments || []) {
      if (c.image_url) c.image_url = await signScreenshot(supabase, c.image_url);
    }
  }
  return tasks;
}

const SITE_URL = 'https://www.mtnsmade.com.au';
const MEMBER_SUPPORT_URL = `${SITE_URL}/profile/support`;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Email a staff reply to the member who owns the ticket. The address comes
 * from the ticket's members row, falling back to the address the ticket was
 * filed with (tickets from a login with no members row). Never from the request.
 */
// deno-lint-ignore no-explicit-any
async function emailReplyToMember(supabase: any, taskId: string, text: string): Promise<{ emailed: boolean; reason?: string }> {
  const { data: task, error } = await supabase
    .from('support_tasks')
    .select('title, member_id, member_name, submitted_email')
    .eq('id', taskId)
    .maybeSingle();
  if (error || !task) return { emailed: false, reason: 'ticket not found' };

  let to: string | null = null;
  let firstName = '';
  if (task.member_id) {
    const { data: member } = await supabase
      .from('members')
      .select('email, first_name, name')
      .eq('id', task.member_id)
      .maybeSingle();
    if (member?.email) to = member.email;
    firstName = member?.first_name || (member?.name || '').split(' ')[0] || '';
  }
  if (!to && task.submitted_email) to = task.submitted_email;
  if (!firstName) firstName = (task.member_name || '').split(' ')[0] || '';
  if (!to) return { emailed: false, reason: 'no member email on this ticket' };

  const greeting = firstName || 'there';
  const title = task.title || 'your support ticket';
  const html = `
<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
  <p>Hi ${escapeHtml(greeting)},</p>
  <p>We've replied to your support ticket <strong>${escapeHtml(title)}</strong>:</p>
  <div style="background: #f7f7f7; border-left: 3px solid #333; padding: 12px 16px; margin: 16px 0; white-space: pre-wrap;">${escapeHtml(text)}</div>
  <p>You can read the full ticket and all our replies on your Support page:</p>
  <p><a href="${MEMBER_SUPPORT_URL}" style="display: inline-block; background: #1a1a1a; color: #fff; padding: 12px 24px; text-decoration: none; border-radius: 4px;">View your ticket</a></p>
  <p>If you have any further questions, just reply to this email.</p>
  <p>Thanks,<br>The MTNS MADE Team</p>
</div>`;
  const plain = `Hi ${greeting},

We've replied to your support ticket "${title}":

${text}

You can read the full ticket and all our replies on your Support page:
${MEMBER_SUPPORT_URL}

If you have any further questions, just reply to this email.

Thanks,
The MTNS MADE Team
`;

  const result = await sendEmail({
    to,
    subject: `Re: ${title}`,
    html,
    text: plain,
    from: FROM_SUPPORT,
  });
  if (!result.success) {
    console.error('admin-data: support reply email failed:', result.error);
    return { emailed: false, reason: 'email send failed' };
  }
  return { emailed: true };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405);

  try {
    await verifyStaff(req);
    const body = await req.json().catch(() => ({}));
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const done = (data: unknown, error: { message: string } | null) => {
      if (error) throw error;
      return json({ data: data ?? null });
    };

    switch (body?.action) {
      case 'whoami':
        return json({ data: { staff: true } });

      case 'recent-members': {
        const { data, error } = await supabase
          .from('members')
          .select(`
            id, memberstack_id, name, email, first_name, last_name, slug,
            subscription_status, profile_complete, webflow_id,
            profile_image_url, header_image_url, bio, suburb_id,
            membership_type_id, membership_types(id, name),
            created_at, updated_at
          `)
          .neq('is_deleted', true)
          .order('created_at', { ascending: false })
          .limit(20);
        return done(data, error);
      }

      case 'member-stats': {
        const { data, error } = await supabase
          .from('members')
          .select('id, subscription_status, profile_complete, webflow_id')
          .neq('is_deleted', true);
        return done(data, error);
      }

      case 'incomplete-profiles': {
        const { data, error } = await supabase
          .from('members')
          .select(`
            id, memberstack_id, name, email, first_name, slug, subscription_status,
            profile_complete, profile_reminder_sent_at, created_at,
            profile_image_url, header_image_url, bio, suburb_id
          `)
          .eq('profile_complete', false)
          .eq('subscription_status', 'active')
          .neq('is_deleted', true)
          .order('created_at', { ascending: true });
        return done(data, error);
      }

      case 'failed-signups': {
        const { data, error } = await supabase
          .from('members')
          .select(`
            id, memberstack_id, name, email, first_name, slug,
            subscription_status, profile_complete, profile_reminder_sent_at, created_at
          `)
          .not('subscription_status', 'in', '("active","lapsed","deleted")')
          .neq('is_deleted', true)
          .order('created_at', { ascending: false })
          .limit(30);
        return done(data, error);
      }

      case 'names-by-memberstack-id': {
        const ids = idList(body.ids);
        if (!ids.length) return json({ data: [] });
        const { data, error } = await supabase
          .from('members')
          .select('memberstack_id, first_name, last_name, name')
          .in('memberstack_id', ids);
        return done(data, error);
      }

      case 'names-by-member-id': {
        const ids = idList(body.ids);
        if (!ids.length) return json({ data: [] });
        const { data, error } = await supabase
          .from('members')
          .select('id, name, first_name, last_name, profile_image_url')
          .in('id', ids);
        return done(data, error);
      }

      case 'member-email': {
        const id = oneId(body.id);
        if (!id) return json({ error: 'id required' }, 400);
        const { data, error } = await supabase
          .from('members')
          .select('email, name')
          .eq('id', id)
          .maybeSingle();
        return done(data, error);
      }

      case 'search-members': {
        const q = typeof body.query === 'string' ? body.query.trim().slice(0, 60) : '';
        if (q.length < 2) return json({ data: [] });
        // Strip characters that have meaning in a PostgREST filter string
        const safe = q.replace(/[%,()*\\:."']/g, ' ');
        const { data, error } = await supabase
          .from('members')
          .select('id, name, slug, business_name')
          .or(`name.ilike.%${safe}%,business_name.ilike.%${safe}%`)
          .eq('subscription_status', 'active')
          .limit(8);
        return done(data, error);
      }

      case 'mark-reminder-sent': {
        const id = oneId(body.id);
        if (!id) return json({ error: 'id required' }, 400);
        const { error } = await supabase
          .from('members')
          .update({ profile_reminder_sent_at: new Date().toISOString() })
          .eq('id', id);
        return done({ ok: true }, error);
      }

      case 'soft-delete-member': {
        const id = oneId(body.id);
        if (!id) return json({ error: 'id required' }, 400);
        const { error } = await supabase
          .from('members')
          .update({
            is_deleted: true,
            subscription_status: 'deleted',
            updated_at: new Date().toISOString(),
          })
          .eq('id', id);
        return done({ ok: true }, error);
      }

      // ---- Events, opportunities, projects and activity (read) ----
      case 'events-recent': {
        const cols = 'id, name, slug, memberstack_id, member_contact_email, is_draft, is_archived, webflow_id, created_at';
        const [pending, published] = await Promise.all([
          supabase.from('events').select(cols).eq('is_draft', true).order('created_at', { ascending: false }).limit(50),
          supabase.from('events').select(cols).eq('is_draft', false).order('created_at', { ascending: false }).limit(50),
        ]);
        if (pending.error) throw pending.error;
        if (published.error) throw published.error;
        return json({ data: [...(pending.data || []), ...(published.data || [])] });
      }

      case 'events-stats': {
        const { data, error } = await supabase.from('events').select('id, is_draft, is_archived, webflow_id');
        return done(data, error);
      }

      case 'event-get': {
        const id = uuidOrEmpty(body.id);
        if (!id) return json({ error: 'id required' }, 400);
        const { data, error } = await supabase.from('events').select('*').eq('id', id).maybeSingle();
        return done(data, error);
      }

      case 'opportunities-recent': {
        const cols = 'id, name, slug, memberstack_id, member_contact_email, opportunity_type, is_draft, is_archived, webflow_id, created_at';
        const [pending, published] = await Promise.all([
          supabase.from('opportunities').select(cols).eq('is_draft', true).order('created_at', { ascending: false }).limit(50),
          supabase.from('opportunities').select(cols).eq('is_draft', false).order('created_at', { ascending: false }).limit(50),
        ]);
        if (pending.error) throw pending.error;
        if (published.error) throw published.error;
        return json({ data: [...(pending.data || []), ...(published.data || [])] });
      }

      case 'opportunities-stats': {
        const { data, error } = await supabase.from('opportunities').select('id, is_draft, is_archived');
        return done(data, error);
      }

      case 'opportunity-get': {
        const id = uuidOrEmpty(body.id);
        if (!id) return json({ error: 'id required' }, 400);
        const { data, error } = await supabase.from('opportunities').select('*').eq('id', id).maybeSingle();
        return done(data, error);
      }

      case 'opportunity-create': {
        // Staff-created listing: a draft, published through manage-opportunity afterwards.
        const f = (body.fields && typeof body.fields === 'object' ? body.fields : {}) as Record<string, unknown>;
        const name = str(f.name, 200);
        if (!name) return json({ error: 'name required' }, 400);
        const type = str(f.opportunity_type, 50);
        if (type && !OPPORTUNITY_TYPES.has(type)) return json({ error: 'invalid type' }, 400);
        const closing = str(f.closing_date, 20);
        if (closing && !/^\d{4}-\d{2}-\d{2}$/.test(closing)) return json({ error: 'invalid closing date' }, 400);
        const base = slugBase(name);
        const { data: similar } = await supabase.from('opportunities').select('slug').or(`slug.eq.${base},slug.like.${base}-%`);
        const taken = new Set((similar || []).map((r: { slug: string }) => r.slug));
        let slug = base;
        for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
        const { data, error } = await supabase
          .from('opportunities')
          .insert({
            name,
            slug,
            opportunity_type: type,
            organization: str(f.organization, 200),
            contact_name: str(f.contact_name, 200),
            member_contact_email: str(f.member_contact_email, 200),
            description: str(f.description, 10000),
            criteria: str(f.criteria, 5000),
            opportunity_url: str(f.opportunity_url, 2000),
            closing_date: closing,
            is_draft: true,
            is_archived: false,
          })
          .select('id')
          .single();
        return done(data, error);
      }

      case 'projects-recent': {
        const { data, error } = await supabase
          .from('projects')
          .select('id, name, slug, member_id, webflow_id, is_draft, is_deleted, created_at, updated_at')
          .eq('is_deleted', false)
          .order('updated_at', { ascending: false })
          .limit(15);
        return done(data, error);
      }

      case 'activity-recent': {
        const { data, error } = await supabase
          .from('activity_log')
          .select('id, member_id, memberstack_id, activity_type, description, entity_type, entity_id, entity_name, member_webflow_url, entity_webflow_url, created_at')
          .order('created_at', { ascending: false })
          .limit(50);
        return done(data, error);
      }

      // ---- Support tasks, comments, screenshots, SOPs ----
      case 'support-tasks-list': {
        const { data, error } = await supabase
          .from('support_tasks')
          .select('*, support_task_comments(*)')
          .order('created_at', { ascending: false });
        if (error) throw error;
        return json({ data: await withSignedComments(supabase, data || []) });
      }

      case 'support-task-get': {
        const id = uuidOrEmpty(body.id);
        if (!id) return json({ error: 'id required' }, 400);
        const { data, error } = await supabase
          .from('support_tasks')
          .select('*, support_task_comments(*)')
          .eq('id', id)
          .maybeSingle();
        if (error) throw error;
        return json({ data: data ? (await withSignedComments(supabase, [data]))[0] : null });
      }

      case 'support-task-create': {
        let fields;
        try { fields = taskFields(body.fields, false); } catch (e) { return json({ error: (e as Error).message }, 400); }
        if (!fields.title) return json({ error: 'title required' }, 400);
        const { data, error } = await supabase.from('support_tasks').insert(fields).select().single();
        return done(data, error);
      }

      case 'support-task-update': {
        const id = uuidOrEmpty(body.id);
        if (!id) return json({ error: 'id required' }, 400);
        let fields;
        try { fields = taskFields(body.fields, true); } catch (e) { return json({ error: (e as Error).message }, 400); }
        const { error } = await supabase
          .from('support_tasks')
          .update({ ...fields, updated_at: new Date().toISOString() })
          .eq('id', id);
        return done({ ok: true }, error);
      }

      case 'support-task-delete': {
        const id = uuidOrEmpty(body.id);
        if (!id) return json({ error: 'id required' }, 400);
        await removeTicketScreenshots(supabase, id);
        const { error: commentError } = await supabase.from('support_task_comments').delete().eq('task_id', id);
        if (commentError) throw commentError;
        const { error } = await supabase.from('support_tasks').delete().eq('id', id);
        return done({ ok: true }, error);
      }

      case 'support-comment-add': {
        const taskId = uuidOrEmpty(body.task_id);
        const text = str(body.body, 10000);
        if (!taskId || !text) return json({ error: 'task and text required' }, 400);
        // An attached screenshot must be one this function signed for the task.
        let imagePath: string | null = null;
        if (typeof body.image_path === 'string' && body.image_path) {
          if (!body.image_path.startsWith(`${taskId}/`) || body.image_path.includes('..')) return json({ error: 'invalid image' }, 400);
          imagePath = body.image_path;
        }
        // A reply to the member is shown on their Support page and emailed to
        // them. Anything else stays an internal staff note.
        const visibleToMember = body.visible_to_member === true;
        const { error } = await supabase.from('support_task_comments').insert({
          task_id: taskId,
          author: 'Support team',
          body: text,
          image_url: imagePath ? `${SUPABASE_URL}/storage/v1/object/${SCREENSHOT_BUCKET}/${imagePath}` : null,
          visible_to_member: visibleToMember,
        });
        if (error) throw error;
        if (!visibleToMember) return json({ data: { ok: true, emailed: false } });
        // The comment is saved either way; report a failed email so staff know.
        const sent = await emailReplyToMember(supabase, taskId, text);
        return json({ data: { ok: true, emailed: sent.emailed, email_error: sent.reason || null } });
      }

      case 'support-screenshot-sign': {
        const taskId = uuidOrEmpty(body.task_id);
        const ext = typeof body.ext === 'string' ? body.ext.toLowerCase().replace(/[^a-z0-9]/g, '') : '';
        if (!taskId || !SCREENSHOT_EXT.has(ext)) return json({ error: 'task and image type required' }, 400);
        const path = `${taskId}/${Date.now()}.${ext}`;
        const { data, error } = await supabase.storage.from(SCREENSHOT_BUCKET).createSignedUploadUrl(path);
        if (error || !data) throw error || new Error('could not sign');
        return json({ data: { path: data.path, token: data.token } });
      }

      case 'message-stats': {
        const monthStart = typeof body.month_start === 'string' ? body.month_start : '';
        if (!monthStart || isNaN(Date.parse(monthStart))) return json({ error: 'month_start required' }, 400);
        const { data, error } = await supabase.rpc('admin_message_stats', { month_start: monthStart });
        return done(data, error);
      }

      case 'sops-list': {
        const { data, error } = await supabase
          .from('sops')
          .select('*')
          .order('category', { ascending: true })
          .order('title', { ascending: true });
        return done(data, error);
      }

      default:
        return json({ error: 'unknown action' }, 400);
    }
  } catch (err) {
    const authResponse = authErrorResponse(err, corsHeaders);
    if (authResponse) return authResponse;
    console.error('admin-data error:', err instanceof Error ? err.message : err);
    return json({ error: 'server error' }, 500);
  }
});
