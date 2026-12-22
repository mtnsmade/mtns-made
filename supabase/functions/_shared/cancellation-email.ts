// MTNS MADE - cancellation confirmation
//
// Cancelling in the Stripe customer portal does not end a membership straight
// away: it runs to the end of the paid period. Memberstack reports this as
// member.plan.updated, and the live member record then carries an end date
// (payment.cancelAtDate, in Unix seconds). This sends one email confirming the
// cancellation and the end date. The separate "your membership has ended" email
// still goes out when the membership actually ends.

import { ADD_ON_PLAN_IDS, isActiveStatus } from './memberstack.ts';
import { STRIPE_PORTAL_LOGIN_URL, button, esc, layout, P } from './payment-emails.ts';

const SITE_URL = 'https://www.mtnsmade.com.au';

interface CancellablePlan {
  planId?: string;
  status?: string;
  payment?: { cancelAtDate?: number | string | null } | null;
}

// When the membership will end, or null if it is not ending. A member with any
// other active membership plan is changing plans, not leaving. Add-on plans
// (brand kit, admin) are not memberships, so they are ignored.
export function scheduledEndDate(plans: CancellablePlan[] | null | undefined, now: Date): Date | null {
  const active = (plans || []).filter(
    (p) => isActiveStatus(p.status) && !(p.planId && ADD_ON_PLAN_IDS.has(p.planId))
  );
  if (active.length === 0) return null;
  let latest = 0;
  for (const plan of active) {
    const seconds = Number(plan.payment?.cancelAtDate);
    if (!Number.isFinite(seconds) || seconds <= 0) return null;
    latest = Math.max(latest, seconds * 1000);
  }
  return latest > now.getTime() ? new Date(latest) : null;
}

export function formatEndDate(date: Date): string {
  return new Intl.DateTimeFormat('en-AU', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Australia/Sydney',
  }).format(date);
}

export function buildCancellationConfirmation(firstName: string, endsAt: Date): { subject: string; html: string; text: string } {
  const name = firstName && firstName.trim() ? firstName.trim() : 'there';
  const date = formatEndDate(endsAt);
  const subject = `Your MTNS MADE membership will end on ${date}`;

  const confirmed = `We've received your cancellation. Your MTNS MADE membership will end on ${date}, and you won't be charged again.`;
  const until = `Until then nothing changes: your profile and projects stay in the directory and you can still log in. After ${date} they will no longer show on the site.`;
  const changed = `Changed your mind? You can keep your membership going any time before ${date}:`;
  const how = `You'll be asked for the email address on your membership, and Stripe will send you a code to confirm it's you.`;
  const reply = `If you didn't ask to cancel, or there's something we could have done better, just reply to this email. We'd love to hear from you.`;

  const html = layout(`              <h2 style="margin: 0 0 20px; color: #333333; font-size: 22px; font-weight: 600;">
                Your cancellation is confirmed
              </h2>
              <p style="${P}">Hi ${esc(name)},</p>
              <p style="${P}">${confirmed}</p>
              <p style="${P}">${until}</p>
              <p style="${P}">${changed}</p>
${button('Keep my membership', STRIPE_PORTAL_LOGIN_URL)}
              <p style="${P}">${how}</p>
              <p style="${P}">${reply}</p>
              <p style="margin: 0; color: #555555; font-size: 16px; line-height: 1.6;">Thank you for being part of it,<br>The MTNS MADE team</p>`);

  const text = `Hi ${name},

${confirmed}

${until}

${changed}
${STRIPE_PORTAL_LOGIN_URL}

${how}

${reply}

Thank you for being part of it,
The MTNS MADE team
${SITE_URL}`;

  return { subject, html, text };
}

export type NoticeResult = 'none' | 'already_sent' | 'sent' | 'failed';

// Send the confirmation once per end date. The row is claimed before sending,
// so two copies of the same event cannot both send, and released if the send
// fails. Never throws: a problem here must not fail the webhook.
export async function confirmCancellation(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  member: { memberstackId: string; email: string; firstName: string },
  plans: CancellablePlan[] | null | undefined,
  send: (email: { to: string; subject: string; html: string; text: string }) => Promise<{ success: boolean; error?: string }>,
  now: Date = new Date()
): Promise<NoticeResult> {
  const table = () => supabase.from('member_cancellation_notices');
  const id = member.memberstackId;
  try {
    const endsAt = scheduledEndDate(plans, now);
    if (!endsAt) {
      const { error } = await table().delete().eq('memberstack_id', id);
      if (error) throw error;
      return 'none';
    }
    if (!member.email) return 'none';

    const iso = endsAt.toISOString();
    const inserted = await table()
      .upsert({ memberstack_id: id, ends_at: iso }, { onConflict: 'memberstack_id', ignoreDuplicates: true })
      .select('memberstack_id');
    if (inserted.error) throw inserted.error;
    let claimed = (inserted.data || []).length > 0;
    if (!claimed) {
      const moved = await table().update({ ends_at: iso }).eq('memberstack_id', id).neq('ends_at', iso).select('memberstack_id');
      if (moved.error) throw moved.error;
      claimed = (moved.data || []).length > 0;
    }
    if (!claimed) return 'already_sent';

    let sent: { success: boolean; error?: string };
    try {
      sent = await send({ to: member.email, ...buildCancellationConfirmation(member.firstName, endsAt) });
    } catch (err) {
      sent = { success: false, error: err instanceof Error ? err.message : String(err) };
    }
    if (sent.success) return 'sent';
    console.error('Cancellation confirmation failed to send:', id, sent.error);
    await table().delete().eq('memberstack_id', id);
    return 'failed';
  } catch (err) {
    console.error('Cancellation confirmation error:', id, err);
    return 'failed';
  }
}
