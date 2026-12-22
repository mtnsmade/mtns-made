// Supabase Edge Function: Lapsed Member Cleanup
// Member Non-Payment Lifecycle SOP — runs daily.
// Day 20 since lapse: sends a final retention warning email (once, guarded by retention_warning_sent).
// 10+ days after that warning was actually sent: hard-deletes the member's site data by
// replaying the existing memberstack-webhook `member.deleted` handler (Webflow item +
// storage images deleted, Supabase row soft-deleted, projects archived, site republished)
// — this does NOT touch the member's actual Memberstack/Stripe account, only their site
// presence and data.
//
// Safety design (added after the 2026-07-18 incident where a stale historical
// subscription_lapsed_at value caused 42 members to be hard-deleted with zero warning):
//  1. Hard delete is gated on retention_warning_sent_at (a timestamp WE set when we send
//     the warning), not on subscription_lapsed_at — which can be stale or historical.
//     No warning ever sent = no delete, no matter how old subscription_lapsed_at is.
//  2. Every warning AND every delete re-checks the member's live Memberstack status
//     immediately beforehand and skips if they're actually active again.
//  3. Supports a dry-run mode ({"dryRun": true} in the POST body) that logs every decision
//     with zero writes/emails/deletes.
//  4. Throttled with a delay between members to avoid partial silent Webflow failures.

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { sendEmail, FROM_HELLO } from '../_shared/gmail.ts';
import { hasActivePlan } from '../_shared/memberstack.ts';
import { requireInternal, authErrorResponse } from '../_shared/auth.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const MEMBERSTACK_API_KEY = Deno.env.get('MEMBERSTACK_API_KEY') || '';
const SITE_URL = 'https://www.mtnsmade.com.au';

const FINAL_WARNING_DAY = 20;
const MIN_DAYS_AFTER_WARNING_BEFORE_DELETE = 10;
const DELAY_BETWEEN_MEMBERS_MS = 500;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

function getSupabaseClient() {
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
}

interface LapsedMember {
  id: string;
  memberstack_id: string;
  email: string | null;
  first_name: string | null;
  name: string | null;
  subscription_lapsed_at: string;
  retention_warning_sent: boolean;
  retention_warning_sent_at: string | null;
}

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Re-verify the member is still genuinely non-active in Memberstack right now, immediately
// before taking any action. Never rely on Supabase's cached status alone for this — it can
// be stale (a payment retry can succeed at any time, or an old historical timestamp may not
// reflect reality at all).
async function isStillActiveInMemberstack(memberstackId: string): Promise<boolean> {
  if (!MEMBERSTACK_API_KEY) {
    throw new Error('MEMBERSTACK_API_KEY not configured — refusing to act without a live check');
  }
  const response = await fetch(`https://admin.memberstack.com/members/${memberstackId}`, {
    headers: { 'X-API-KEY': MEMBERSTACK_API_KEY, 'Content-Type': 'application/json' },
  });
  if (!response.ok) {
    // If Memberstack can't be reached, fail safe — treat as "still active" so we skip
    // rather than risk an irreversible action on bad information.
    console.error('isStillActiveInMemberstack: fetch failed, failing safe (treating as active)', memberstackId);
    return true;
  }
  const data = await response.json();
  const planConnections = data?.data?.planConnections || [];
  // Was ACTIVE-only, which meant a TRIALING member - a genuine current
  // customer in a trial period - could be wrongly treated as inactive by
  // this function's last line of defense before an irreversible delete.
  return hasActivePlan(planConnections);
}

async function sendFinalRetentionWarningEmail(email: string, firstName: string, deleteDate: string): Promise<boolean> {
  // /members/plans does not exist. Lapsed members log in, then choose a plan.
  const loginUrl = SITE_URL + '/login';
  const rejoinUrl = SITE_URL + '/join/type';

  const emailHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #f5f5f5;">
    <tr>
      <td align="center" style="padding: 40px 20px;">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.05);">
          <tr>
            <td style="background-color: #1a1a1a; padding: 32px 40px; text-align: center;">
              <img src="https://cdn.prod.website-files.com/64229aff3da29012f062753c/64c8c73cbe927ed3e4ade8df_mtns-made-white.svg" alt="MTNS MADE" width="180" style="display: block; margin: 0 auto;">
            </td>
          </tr>
          <tr>
            <td style="padding: 40px;">
              <h2 style="margin: 0 0 20px; color: #333333; font-size: 22px; font-weight: 600;">
                Your profile data will be removed soon
              </h2>
              <p style="margin: 0 0 20px; color: #555555; font-size: 16px; line-height: 1.6;">
                Hi ${firstName || 'there'}, your MTNS MADE profile has been archived since your membership payment lapsed. We haven't heard from you, so this is a reminder that your profile and portfolio data will be permanently removed on <strong>${deleteDate}</strong> unless you reactivate before then.
              </p>
              <p style="margin: 0 0 30px; color: #555555; font-size: 16px; line-height: 1.6;">
                To keep your profile and everything on it, <a href="${loginUrl}" style="color: #1a1a1a; font-weight: 600;">log in</a> with this email address before that date, then choose your membership.
              </p>
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 0 auto 30px;">
                <tr>
                  <td style="background-color: #1a1a1a; border-radius: 6px;">
                    <a href="${rejoinUrl}" style="display: inline-block; padding: 16px 32px; color: #ffffff; text-decoration: none; font-size: 16px; font-weight: 600;">
                      Reactivate my profile
                    </a>
                  </td>
                </tr>
              </table>
              <p style="margin: 0; color: #888888; font-size: 14px; line-height: 1.6;">
                Questions? Reply to this email and we'll be happy to help.
              </p>
            </td>
          </tr>
          <tr>
            <td style="background-color: #f9f9f9; padding: 24px 40px; text-align: center; border-top: 1px solid #eeeeee;">
              <p style="margin: 0; color: #aaaaaa; font-size: 12px;">
                <a href="${SITE_URL}" style="color: #888888;">mtnsmade.com.au</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const emailText = `Hi ${firstName || 'there'},

Your MTNS MADE profile has been archived since your membership payment lapsed. We haven't heard from you, so this is a reminder that your profile and portfolio data will be permanently removed on ${deleteDate} unless you reactivate before then.

To keep your profile and everything on it, before that date:
1. Log in with this email address: ${loginUrl}
2. Choose your membership: ${rejoinUrl}

Questions? Reply to this email and we'll be happy to help.

MTNS MADE
${SITE_URL}`;

  try {
    await sendEmail({
      to: email,
      subject: 'Your MTNS MADE profile data will be removed soon',
      html: emailHtml,
      text: emailText,
      from: FROM_HELLO,
    });
    return true;
  } catch (error) {
    console.error('Error sending final retention warning email:', error);
    return false;
  }
}

// Returns whether the delete actually succeeded, so the caller can report
// it honestly instead of always counting it as a success. Previously this
// only logged a console.error on failure - the caller incremented
// deletedCount and recorded "hard-deleted" regardless of whether the
// underlying webhook call actually did anything. As of Batch 7,
// memberstack-webhook's member.deleted handler is also now safe to retry:
// it only marks Supabase is_deleted after the Webflow delete succeeds, so a
// failed attempt here leaves the member fully intact and eligible to be
// picked up again on tomorrow's run.
async function hardDeleteMember(memberstackId: string): Promise<boolean> {
  const response = await fetch(`${SUPABASE_URL}/functions/v1/memberstack-webhook`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      // As of Batch 9, memberstack-webhook enforces Svix signature
      // verification on real Memberstack traffic. This call is a trusted
      // internal server-to-server replay with no Svix signature of its own,
      // so it authenticates via the shared service-role bearer token
      // instead - without this, every hard-delete attempt would get
      // rejected with a 401.
      'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
    },
    body: JSON.stringify({ event: 'member.deleted', payload: { id: memberstackId } }),
  });
  if (!response.ok) {
    console.error('hardDeleteMember: memberstack-webhook call failed', memberstackId, await response.text());
    return false;
  }
  return true;
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  // Internal callers only (service role key or x-internal-secret). Any cron
  // job that runs this must send the secret from Vault, as the support
  // report job does (migration 050).
  try {
    requireInternal(req);
  } catch (err) {
    const denied = authErrorResponse(err, corsHeaders);
    if (denied) return denied;
    throw err;
  }

  try {
    let dryRun = false;
    try {
      const body = await req.json();
      dryRun = body?.dryRun === true;
    } catch {
      // no body / not JSON — default to live run (matches cron's plain POST)
    }

    const supabase = getSupabaseClient();

    const { data: lapsedMembers, error } = await supabase
      .from('members')
      .select('id, memberstack_id, email, first_name, name, subscription_lapsed_at, retention_warning_sent, retention_warning_sent_at')
      .eq('subscription_status', 'lapsed')
      .eq('is_deleted', false)
      .not('subscription_lapsed_at', 'is', null);

    if (error) throw error;

    const now = Date.now();
    let warningsSent = 0;
    let warningFailedCount = 0;
    let deletedCount = 0;
    let deleteFailedCount = 0;
    let skippedStillActive = 0;
    const decisions: Array<{ name: string; action: string }> = [];

    for (const member of (lapsedMembers || []) as LapsedMember[]) {
      const lapsedAt = new Date(member.subscription_lapsed_at).getTime();
      const daysSinceLapse = Math.floor((now - lapsedAt) / (1000 * 60 * 60 * 24));
      const label = member.name || member.email || member.id;

      // Hard delete is gated on OUR OWN recorded warning time, never on subscription_lapsed_at
      // alone — that value can be stale or set by an unrelated historical process.
      const eligibleForDelete = member.retention_warning_sent_at
        && (now - new Date(member.retention_warning_sent_at).getTime()) >= MIN_DAYS_AFTER_WARNING_BEFORE_DELETE * 24 * 60 * 60 * 1000;

      if (eligibleForDelete) {
        if (await isStillActiveInMemberstack(member.memberstack_id)) {
          skippedStillActive++;
          decisions.push({ name: label, action: 'skipped — active in Memberstack, not deleting' });
        } else if (dryRun) {
          decisions.push({ name: label, action: '[DRY RUN] would hard-delete' });
          deletedCount++;
        } else {
          const deleteSucceeded = await hardDeleteMember(member.memberstack_id);
          if (deleteSucceeded) {
            deletedCount++;
            decisions.push({ name: label, action: 'hard-deleted' });
          } else {
            deleteFailedCount++;
            decisions.push({ name: label, action: 'FAILED — hard-delete webhook call did not succeed, will retry on next run' });
          }
        }
      } else if (daysSinceLapse >= FINAL_WARNING_DAY && !member.retention_warning_sent) {
        if (await isStillActiveInMemberstack(member.memberstack_id)) {
          skippedStillActive++;
          decisions.push({ name: label, action: 'skipped — active in Memberstack, not warning' });
        } else {
          const deleteDate = new Date(now + MIN_DAYS_AFTER_WARNING_BEFORE_DELETE * 24 * 60 * 60 * 1000)
            .toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' });

          if (dryRun) {
            decisions.push({ name: label, action: `[DRY RUN] would send final warning (delete date: ${deleteDate})` });
          } else {
            // Only record a warning that was really sent. The record is what allows the
            // delete 10 days later, so a failed or impossible send must not count.
            const sent = member.email
              ? await sendFinalRetentionWarningEmail(member.email, member.first_name || member.name?.split(' ')[0] || '', deleteDate)
              : false;
            if (!sent) {
              warningFailedCount++;
              decisions.push({ name: label, action: 'FAILED: warning not sent, member not marked as warned, will retry on next run' });
              await sleep(DELAY_BETWEEN_MEMBERS_MS);
              continue;
            }
            const { error: markError } = await supabase
              .from('members')
              .update({ retention_warning_sent: true, retention_warning_sent_at: new Date().toISOString() })
              .eq('id', member.id);
            if (markError) console.error('Warning sent but not recorded', member.id, markError);
            decisions.push({ name: label, action: 'sent final warning' });
          }
          warningsSent++;
        }
      } else {
        decisions.push({ name: label, action: `no action (day ${daysSinceLapse} since lapse)` });
      }

      await sleep(DELAY_BETWEEN_MEMBERS_MS);
    }

    console.log(`lapsed-member-cleanup (dryRun=${dryRun}): ${warningsSent} warnings, ${warningFailedCount} warning failures, ${deletedCount} deletes, ${deleteFailedCount} delete failures, ${skippedStillActive} skipped (still active)`);

    return new Response(
      JSON.stringify({ success: true, dryRun, warningsSent, warningFailedCount, deletedCount, deleteFailedCount, skippedStillActive, decisions }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('lapsed-member-cleanup error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
