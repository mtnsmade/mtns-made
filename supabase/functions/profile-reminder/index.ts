/**
 * MTNS MADE - Profile Completion Reminder
 * Weekly email to paying members whose profile is incomplete, listing what
 * is still missing. It repeats every week until the profile is complete.
 * Members whose profile only looks incomplete (nothing is missing) are not
 * emailed: they are listed in the admin summary to be checked.
 *
 * Run modes:
 * - POST { mode: 'scheduled' } - Send to members 1+ day old, not reminded in the last 6 days
 * - POST { mode: 'batch' } - Send to ALL incomplete profiles (one-time catch-up)
 * - POST { mode: 'test', email: 'test@example.com', name?: 'First Name' } - Send test email
 */

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { requireInternal, authErrorResponse } from '../_shared/auth.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

import { sendEmail, FROM_HELLO, FROM_SUPPORT } from '../_shared/gmail.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const ADMIN_EMAIL = Deno.env.get('ADMIN_EMAIL') || 'support@mtnsmade.com.au';
const SITE_URL = 'https://www.mtnsmade.com.au';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

// Email template
function getEmailHtml(firstName: string, missing: string[]): string {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Complete Your MTNS MADE Profile</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #f5f5f5;">
    <tr>
      <td align="center" style="padding: 40px 20px;">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.05);">
          <!-- Header -->
          <tr>
            <td style="background-color: #1a1a1a; padding: 32px 40px; text-align: center;">
              <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 600;">MTNS MADE</h1>
            </td>
          </tr>

          <!-- Content -->
          <tr>
            <td style="padding: 40px;">
              <h2 style="margin: 0 0 20px; color: #333333; font-size: 22px; font-weight: 600;">
                Hi ${firstName || 'there'},
              </h2>

              <p style="margin: 0 0 20px; color: #555555; font-size: 16px; line-height: 1.6;">
                Your MTNS MADE profile isn't finished yet. A complete profile helps people find you in the directory and shows your work at its best.
              </p>

              <p style="margin: 0 0 12px; color: #555555; font-size: 16px; line-height: 1.6;">
                <strong>Still to add:</strong>
              </p>

              <ul style="margin: 0 0 30px; padding-left: 20px; color: #555555; font-size: 16px; line-height: 1.8;">
                ${missing.map((m) => `<li>${m}</li>`).join('')}
              </ul>

              <!-- CTA Button -->
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 0 auto;">
                <tr>
                  <td style="background-color: #1a1a1a; border-radius: 6px;">
                    <a href="${SITE_URL}/profile/start" style="display: inline-block; padding: 16px 32px; color: #ffffff; text-decoration: none; font-size: 16px; font-weight: 600;">
                      Finish your profile
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin: 30px 0 0; color: #888888; font-size: 14px; line-height: 1.6;">
                We'll send this reminder each week until your profile is complete. Questions? Just reply to this email.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #f9f9f9; padding: 24px 40px; text-align: center; border-top: 1px solid #eeeeee;">
              <p style="margin: 0 0 8px; color: #888888; font-size: 14px;">
                Blue Mountains Creative Community
              </p>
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
</html>
`;
}

function getEmailText(firstName: string, missing: string[]): string {
  return `
Hi ${firstName || 'there'},

Your MTNS MADE profile isn't finished yet. A complete profile helps people find you in the directory and shows your work at its best.

Still to add:
${missing.map((m) => `- ${m}`).join('\n')}

Finish your profile: ${SITE_URL}/profile/start

We'll send this reminder each week until your profile is complete. Questions? Just reply to this email.

MTNS MADE
Blue Mountains Creative Community
${SITE_URL}
`;
}

// What a member still needs, using the same rules as the Edit Profile page
// (member-edit-profile-supabase.js): profile photo, header image, a bio of 20+
// characters, a location and at least one category.
const CATEGORY_TABLES = ['member_sub_directories', 'member_space_categories', 'member_supplier_categories'];

async function getMissingItems(members: Array<{ id: string; profile_image_url: string | null; header_image_url: string | null; bio: string | null; suburb_id: string | null }>): Promise<Map<string, string[]>> {
  const withCategory = new Set<string>();
  const ids = members.map((m) => m.id);
  for (let i = 0; i < ids.length; i += 100) {
    const chunk = ids.slice(i, i + 100);
    for (const table of CATEGORY_TABLES) {
      const { data, error } = await supabase.from(table).select('member_id').in('member_id', chunk);
      if (error) throw error;
      (data || []).forEach((r: { member_id: string }) => withCategory.add(r.member_id));
    }
  }
  const result = new Map<string, string[]>();
  for (const m of members) {
    const missing: string[] = [];
    if (!m.profile_image_url) missing.push('A profile photo');
    if (!m.header_image_url) missing.push('A header (feature) image');
    if ((m.bio || '').trim().length < 20) missing.push('A short bio');
    if (!m.suburb_id) missing.push('Your location');
    if (!withCategory.has(m.id)) missing.push('At least one category');
    result.set(m.id, missing);
  }
  return result;
}

async function sendReminderEmail(to: string, firstName: string, missing: string[]): Promise<boolean> {
  try {
    const result = await sendEmail({
      to,
      subject: 'Finish your MTNS MADE profile',
      html: getEmailHtml(firstName, missing),
      text: getEmailText(firstName, missing),
      from: FROM_HELLO,
    });

    if (!result.success) {
      console.error(`Failed to send to ${to}:`, result.error);
      return false;
    }

    console.log(`Email sent to ${to}: ${result.id}`);
    return true;
  } catch (error) {
    console.error(`Error sending to ${to}:`, error);
    return false;
  }
}

async function getIncompleteMembers(mode: 'scheduled' | 'batch') {
  let query = supabase
    .from('members')
    .select('id, email, first_name, created_at, profile_reminder_sent_at, profile_image_url, header_image_url, bio, suburb_id')
    .eq('profile_complete', false)
    .eq('subscription_status', 'active')
    .eq('is_deleted', false)
    .not('email', 'is', null);

  if (mode === 'scheduled') {
    // Members who joined more than a day ago and have not had a reminder in
    // the last 6 days (6, not 7, so a late cron run never skips a week).
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const sixDaysAgo = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString();
    query = query
      .lt('created_at', oneDayAgo)
      .or(`profile_reminder_sent_at.is.null,profile_reminder_sent_at.lt.${sixDaysAgo}`);
  } else {
    // Batch mode: all incomplete profiles not yet reminded
    query = query.is('profile_reminder_sent_at', null);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error fetching members:', error);
    throw error;
  }

  return data || [];
}

async function markReminderSent(memberId: string) {
  const { error } = await supabase
    .from('members')
    .update({ profile_reminder_sent_at: new Date().toISOString() })
    .eq('id', memberId);

  if (error) {
    console.error(`Error marking reminder sent for ${memberId}:`, error);
  }
}

// Send weekly summary to admin
async function sendAdminSummary(
  sentMembers: Array<{ email: string; first_name: string }>,
  failedCount: number,
  looksComplete: Array<{ email: string; first_name: string }> = []
): Promise<void> {
  const looksCompleteHtml = looksComplete.length > 0
    ? `<p style="margin: 0 0 12px; color: #333; font-size: 14px; font-weight: 600;">Marked incomplete but nothing is missing (not emailed, please check):</p>
              <ul style="margin: 0 0 24px; padding-left: 20px; color: #555; font-size: 14px; line-height: 1.8;">${looksComplete.map(m => `<li>${m.first_name || 'Unknown'} (${m.email})</li>`).join('')}</ul>`
    : '';
  const looksCompleteText = looksComplete.length > 0
    ? `\nMarked incomplete but nothing is missing (not emailed, please check):\n${looksComplete.map(m => `- ${m.first_name || 'Unknown'} (${m.email})`).join('\n')}\n`
    : '';

  const totalSent = sentMembers.length;
  const membersList = sentMembers.length > 0
    ? sentMembers.map(m => `- ${m.first_name || 'Unknown'} (${m.email})`).join('\n')
    : '- None';

  const membersListHtml = sentMembers.length > 0
    ? sentMembers.map(m => `<li>${m.first_name || 'Unknown'} (${m.email})</li>`).join('')
    : '<li>None</li>';

  const emailHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Weekly Profile Reminder Summary</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #f5f5f5;">
    <tr>
      <td align="center" style="padding: 40px 20px;">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.05);">
          <tr>
            <td style="background-color: #1a1a1a; padding: 24px 40px; text-align: center;">
              <h1 style="margin: 0; color: #ffffff; font-size: 20px; font-weight: 600;">Weekly Profile Reminder Summary</h1>
            </td>
          </tr>
          <tr>
            <td style="padding: 32px 40px;">
              <p style="margin: 0 0 24px; color: #333; font-size: 16px;">
                The weekly profile reminder job has completed.
              </p>

              <div style="background: #f9f9f9; border-radius: 8px; padding: 20px; margin-bottom: 24px;">
                <table style="width: 100%;">
                  <tr>
                    <td style="padding: 8px 0; color: #666; font-size: 14px;">Reminders sent:</td>
                    <td style="padding: 8px 0; color: #1a1a1a; font-size: 14px; font-weight: 600; text-align: right;">${totalSent}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #666; font-size: 14px;">Failed:</td>
                    <td style="padding: 8px 0; color: ${failedCount > 0 ? '#dc3545' : '#1a1a1a'}; font-size: 14px; font-weight: 600; text-align: right;">${failedCount}</td>
                  </tr>
                </table>
              </div>

              ${totalSent > 0 ? `
              <p style="margin: 0 0 12px; color: #333; font-size: 14px; font-weight: 600;">Members contacted:</p>
              <ul style="margin: 0 0 24px; padding-left: 20px; color: #555; font-size: 14px; line-height: 1.8;">
                ${membersListHtml}
              </ul>
              ` : '<p style="margin: 0 0 24px; color: #666; font-size: 14px;">No members needed reminding this week.</p>'}

              ${looksCompleteHtml}

              <table role="presentation" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="background-color: #1a1a1a; border-radius: 6px;">
                    <a href="${SITE_URL}/admin/dashboard" style="display: inline-block; padding: 12px 24px; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 600;">
                      View Admin Dashboard
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="background-color: #f9f9f9; padding: 16px 40px; text-align: center; border-top: 1px solid #eee;">
              <p style="margin: 0; color: #999; font-size: 12px;">
                This is an automated summary from MTNS MADE
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;

  const emailText = `Weekly Profile Reminder Summary

The weekly profile reminder job has completed.

Reminders sent: ${totalSent}
Failed: ${failedCount}

Members contacted:
${membersList}
${looksCompleteText}
View Admin Dashboard: ${SITE_URL}/admin

---
This is an automated summary from MTNS MADE
`;

  try {
    await sendEmail({
      to: ADMIN_EMAIL,
      subject: `Weekly Profile Reminder: ${totalSent} sent, ${failedCount} failed`,
      html: emailHtml,
      text: emailText,
      from: FROM_SUPPORT,
    });
    console.log('Admin summary email sent to:', ADMIN_EMAIL);
  } catch (error) {
    console.error('Error sending admin summary:', error);
  }
}

serve(async (req) => {
  try {
    requireInternal(req);
  } catch (err) {
    const denied = authErrorResponse(err, {});
    if (denied) return denied;
    throw err;
  }
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      },
    });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const mode = body.mode || 'scheduled';

    console.log(`Profile reminder running in ${mode} mode`);

    // Test mode
    if (mode === 'test') {
      const testEmail = body.email;
      if (!testEmail) {
        return new Response(
          JSON.stringify({ success: false, error: 'Test mode requires email parameter' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
      }

      const sent = await sendReminderEmail(testEmail, body.name || 'Test User', ['A profile photo', 'A header (feature) image']);
      return new Response(
        JSON.stringify({ success: sent, mode: 'test', email: testEmail }),
        { headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Get members to email, and what each one is missing
    const members = await getIncompleteMembers(mode);
    const missingById = await getMissingItems(members);
    const toEmail = members.filter((m) => (missingById.get(m.id) || []).length > 0);
    // Flagged incomplete but nothing is missing: the profile_complete flag is
    // probably wrong. Don't email them; list
    // them for staff.
    const looksComplete = members.filter((m) => (missingById.get(m.id) || []).length === 0);
    console.log(`Found ${toEmail.length} members to remind, ${looksComplete.length} that look complete`);

    // dryRun: report who would be emailed, send nothing, change nothing
    if (body.dryRun === true) {
      const counts: Record<string, number> = {};
      toEmail.forEach((m) => { const k = (missingById.get(m.id) || []).join(' + '); counts[k] = (counts[k] || 0) + 1; });
      return new Response(
        JSON.stringify({ success: true, mode, dryRun: true, wouldSend: toEmail.length, looksComplete: looksComplete.length, missing: counts }),
        { headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Send emails
    let sent = 0;
    let failed = 0;
    const sentMembers: Array<{ email: string; first_name: string }> = [];

    for (const member of toEmail) {
      const success = await sendReminderEmail(member.email, member.first_name, missingById.get(member.id) || []);

      if (success) {
        await markReminderSent(member.id);
        sent++;
        sentMembers.push({ email: member.email, first_name: member.first_name });
      } else {
        failed++;
      }

      // Rate limit: 500ms between emails
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    console.log(`Reminder complete: ${sent} sent, ${failed} failed`);

    // Send admin summary (always, even if no reminders sent)
    await new Promise(resolve => setTimeout(resolve, 500));
    await sendAdminSummary(sentMembers, failed, looksComplete);

    return new Response(
      JSON.stringify({ success: true, mode, sent, failed, looksComplete: looksComplete.length, total: members.length }),
      { headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Profile reminder error:', error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
});
