/**
 * MTNS MADE - Send Email Edge Function
 * Generic email sending via Gmail API (service account + domain-wide delegation)
 *
 * Who may send, and to whom:
 *
 * 1. `from` is limited in _shared/gmail.ts to hello@ and support@.
 *
 * 2. A caller presenting the shared internal secret is trusted and may mail
 *    anyone (server-to-server: support-report, cron).
 *
 * 3. Calls from the browser need a staff login (X-Member-Token, checked with
 *    verifyStaff), and may only mail an address that already exists in our own
 *    data: a member, someone who has sent us an enquiry, or one of our own
 *    inboxes.
 *
 * Do not widen any of these.
 */

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { sendEmail } from '../_shared/gmail.ts';
import { verifyStaff, authErrorResponse } from '../_shared/auth.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const INTERNAL_FN_SECRET = Deno.env.get('INTERNAL_FN_SECRET') || '';

// Addresses always permitted: the MTNS MADE inboxes, which receive staff
// notifications such as new support tasks.
const INTERNAL_RECIPIENTS = new Set([
  'hello@mtnsmade.com.au',
  'support@mtnsmade.com.au',
]);

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, apikey, x-client-info, x-internal-secret, x-member-token',
};

/** Length-safe constant-time compare, so the secret can't be recovered by timing. */
function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function normaliseRecipients(to: unknown): string[] {
  const list = Array.isArray(to) ? to : [to];
  return list
    .filter((v): v is string => typeof v === 'string')
    // strip any "Name <addr>" wrapper and normalise for comparison
    .map((v) => (v.match(/<(.+)>/)?.[1] ?? v).trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Untrusted callers may only mail addresses we already hold. Checked against the
 * DB with the service role so RLS can't be used to widen the answer.
 */
async function allRecipientsKnown(recipients: string[]): Promise<{ ok: boolean; unknown: string[] }> {
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  const unknown: string[] = [];

  for (const addr of recipients) {
    if (INTERNAL_RECIPIENTS.has(addr)) continue;

    const { data: member } = await supabase
      .from('members')
      .select('id')
      .ilike('email', addr)
      .limit(1)
      .maybeSingle();
    if (member) continue;

    // People who have contacted a member through the site get replies here.
    const { data: enquirer } = await supabase
      .from('messages')
      .select('id')
      .ilike('sender_email', addr)
      .limit(1)
      .maybeSingle();
    if (enquirer) continue;

    // Support tickets can be filed by someone with no members row (the
    // "orphaned Memberstack account" case submit-support-ticket handles), and
    // staff reply to those from the dashboard.
    const { data: ticketSubmitter } = await supabase
      .from('support_tasks')
      .select('id')
      .ilike('submitted_email', addr)
      .limit(1)
      .maybeSingle();
    if (ticketSubmitter) continue;

    unknown.push(addr);
  }

  return { ok: unknown.length === 0, unknown };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json();

    if (!body.to || !body.subject) {
      return new Response(
        JSON.stringify({ success: false, error: 'Missing required fields: to, subject' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!body.html && !body.text) {
      return new Response(
        JSON.stringify({ success: false, error: 'Missing required field: html or text' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Trusted server-to-server callers present the shared secret and skip the
    // recipient gate. Everything else is treated as coming from the browser.
    const presented = req.headers.get('x-internal-secret') || '';
    const isInternal =
      INTERNAL_FN_SECRET.length > 0 && constantTimeEqual(presented, INTERNAL_FN_SECRET);

    if (!isInternal) {
      // A browser (the admin dashboard) must be a logged-in staff member.
      try {
        await verifyStaff(req);
      } catch (err) {
        const denied = authErrorResponse(err, corsHeaders);
        if (denied) return denied;
        throw err;
      }
      const recipients = normaliseRecipients(body.to).concat(normaliseRecipients(body.cc ?? []));
      if (recipients.length === 0) {
        return new Response(
          JSON.stringify({ success: false, error: 'No valid recipient address supplied' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const { ok, unknown } = await allRecipientsKnown(recipients);
      if (!ok) {
        // Deliberately vague to the caller; the detail goes to our logs only, so
        // this can't be used to probe whether a given address is a member.
        console.warn(`send-email: blocked unknown recipient(s): ${unknown.join(', ')}`);
        return new Response(
          JSON.stringify({ success: false, error: 'Recipient not permitted' }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    const result = await sendEmail({
      to: body.to,
      subject: body.subject,
      html: body.html || body.text.replace(/\n/g, '<br>'),
      text: body.text,
      // `from` is allowlisted inside _shared/gmail.ts - anything not hello@ or
      // support@ is coerced to hello@ there, so a caller cannot impersonate.
      from: body.from,
      replyTo: body.replyTo,
      cc: body.cc,
    });

    return new Response(JSON.stringify(result), {
      status: result.success ? 200 : 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Handler error:', error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
