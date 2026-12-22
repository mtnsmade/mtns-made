// MTNS MADE - payment-problem emails
//
// Two friendly emails for a member whose renewal payment is failing (Memberstack
// status REQUIRES_PAYMENT): one soon after the failure and one reminder a week
// later. They sit alongside Stripe's own failed-payment email: same fix (the
// Stripe customer portal), but in MTNS MADE's voice and from hello@.
//
// Why this exists: a member with a failing payment is locked out of every
// member page (Memberstack treats REQUIRES_PAYMENT as "no paid plan" and sends
// them to /tools/road-block), while their public profile stays live during the
// grace period. Until now nothing on our side told them how to fix it. The
// copy was approved by Paul on 2026-12-15.
//
// Pure functions only (no network, no Deno APIs) so the due-date rules can be
// tested directly. subscription-reconcile does the sending and the bookkeeping.

// Stripe's no-code customer portal login: the member enters the email on their
// membership, Stripe sends a code, and they can update their card without
// logging in to our site. The same link is in the member nav at /profile/start.
export const STRIPE_PORTAL_LOGIN_URL = 'https://billing.stripe.com/p/login/00gbLyawv9gudgI8ww';

const SITE_URL = 'https://www.mtnsmade.com.au';

export type PaymentEmailKind = 'first' | 'reminder';

export interface PaymentStatusRow {
  payment_failing_since: string;
  first_email_sent_at: string | null;
  reminder_email_sent_at: string | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;

// Which emails are due for a member whose payment has been failing since
// `payment_failing_since`. Windows are deliberately wide so a missed nightly
// run doesn't lose an email:
// - first: only in the first 4 days. Someone first seen failing later than that
//   (for example a backfilled row) is not sent a "this just happened" email.
// - reminder: from day 7 to day 12. Stripe cancels the subscription roughly 14
//   days after the first failed attempt, so a reminder after that is pointless.
export function paymentEmailsDue(row: PaymentStatusRow, now: Date): PaymentEmailKind[] {
  const since = new Date(row.payment_failing_since).getTime();
  if (Number.isNaN(since)) return [];
  const days = (now.getTime() - since) / DAY_MS;
  const due: PaymentEmailKind[] = [];
  if (!row.first_email_sent_at && days >= 0 && days < 4) due.push('first');
  if (!row.reminder_email_sent_at && days >= 7 && days < 13) due.push('reminder');
  return due;
}

export function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

interface EmailParts {
  subject: string;
  html: string;
  text: string;
}

export function layout(innerHtml: string): string {
  return `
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
${innerHtml}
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
}

export const P = 'margin: 0 0 20px; color: #555555; font-size: 16px; line-height: 1.6;';

export function button(label: string, url: string): string {
  return `              <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 0 auto 30px;">
                <tr>
                  <td style="background-color: #1a1a1a; border-radius: 6px;">
                    <a href="${url}" style="display: inline-block; padding: 16px 32px; color: #ffffff; text-decoration: none; font-size: 16px; font-weight: 600;">
                      ${label}
                    </a>
                  </td>
                </tr>
              </table>`;
}

export function buildPaymentEmail(kind: PaymentEmailKind, firstName: string): EmailParts {
  const name = firstName && firstName.trim() ? firstName.trim() : 'there';
  const portal = STRIPE_PORTAL_LOGIN_URL;

  if (kind === 'first') {
    const subject = "Your MTNS MADE membership payment didn't go through";
    const html = layout(`              <h2 style="margin: 0 0 20px; color: #333333; font-size: 22px; font-weight: 600;">
                Your payment didn't go through
              </h2>
              <p style="${P}">Hi ${esc(name)},</p>
              <p style="${P}">We tried to take your MTNS MADE membership payment but it didn't go through. This is usually an expired or replaced card, and it's easy to fix.</p>
              <p style="${P}">Your profile is still live for now. To keep it that way, please update your payment details:</p>
${button('Update payment method', portal)}
              <p style="${P}">You'll be asked for the email address on your membership, and Stripe will send you a code to confirm it's you. You don't need to log in to the MTNS MADE site.</p>
              <p style="${P}">Once your details are updated, the payment is retried automatically and your membership carries on as normal.</p>
              <p style="${P}">If you'd rather pay another way, or something doesn't look right, just reply to this email and we'll sort it out.</p>
              <p style="margin: 0; color: #555555; font-size: 16px; line-height: 1.6;">Cheers,<br>The MTNS MADE team</p>`);
    const text = `Hi ${name},

We tried to take your MTNS MADE membership payment but it didn't go through. This is usually an expired or replaced card, and it's easy to fix.

Your profile is still live for now. To keep it that way, please update your payment details:
${portal}

You'll be asked for the email address on your membership, and Stripe will send you a code to confirm it's you. You don't need to log in to the MTNS MADE site.

Once your details are updated, the payment is retried automatically and your membership carries on as normal.

If you'd rather pay another way, or something doesn't look right, just reply to this email and we'll sort it out.

Cheers,
The MTNS MADE team
${SITE_URL}`;
    return { subject, html, text };
  }

  const subject = 'Reminder: your MTNS MADE membership payment is still outstanding';
  const html = layout(`              <h2 style="margin: 0 0 20px; color: #333333; font-size: 22px; font-weight: 600;">
                Your payment is still outstanding
              </h2>
              <p style="${P}">Hi ${esc(name)},</p>
              <p style="${P}">Your MTNS MADE membership payment still hasn't gone through. If it isn't sorted in the coming days, your membership will end automatically and your profile will come out of the directory.</p>
${button('Update payment method', portal)}
              <p style="${P}">It only takes a minute. If you've already updated your details, thank you, there's nothing more to do. If you've decided not to continue, you don't need to do anything. If you'd like to pay another way or want a hand, reply to this email.</p>
              <p style="margin: 0; color: #555555; font-size: 16px; line-height: 1.6;">Cheers,<br>The MTNS MADE team</p>`);
  const text = `Hi ${name},

Your MTNS MADE membership payment still hasn't gone through. If it isn't sorted in the coming days, your membership will end automatically and your profile will come out of the directory.

Update your payment method:
${portal}

It only takes a minute. If you've already updated your details, thank you, there's nothing more to do. If you've decided not to continue, you don't need to do anything. If you'd like to pay another way or want a hand, reply to this email.

Cheers,
The MTNS MADE team
${SITE_URL}`;
  return { subject, html, text };
}
