-- 064_sop_nonpayment_update.sql
--
-- Rewrites the "Member Non-Payment Lifecycle" SOP (originally migration 037) to
-- match how things work as of 2026-12-15:
--   * Stripe now cancels a subscription about 14 days after the first failed
--     payment (the old text said a failing card is left untouched until a
--     manual cancel, which no longer matches what happens).
--   * New "when a payment fails" stage: what the member experiences, the
--     payment-problem emails (migration 063), the Road Block page, the Stripe
--     update link, and what staff can do.
--   * Day 0 email rewritten and its dead Resubscribe link fixed; the signup page
--     now has a "Welcome back" rejoin step.
--   * Open items corrected (the site-republish note was out of date).
-- Re-runnable: it replaces the row's content by title.

UPDATE public.sops
SET content = $sop$WHAT THIS COVERS
What happens to a member whose payment fails, and what happens, automatically, when their Memberstack subscription is cancelled. Written 15 Dec 2026 from the real cases of two members: one whose renewal was failing, and one whose subscription had been cancelled by Stripe.

STAGE 1: A PAYMENT FAILS (before anything is cancelled)

What the member experiences
- Stripe tries the card, it fails, and Stripe emails them its own "payment was unsuccessful" message with an Update payment method button.
- Memberstack marks their plan REQUIRES_PAYMENT. Memberstack then treats them as having no paid plan, so every member page (Edit Profile, Messages, Support and so on) sends them to the Road Block page. They can still log in; they just cannot get past that page. This is why "I can't log in" is the usual report.
- Their public profile stays live. We deliberately do not hide anyone while Stripe is still retrying.

What we do
- The nightly reconcile job (subscription-reconcile) records the date the failure started in member_payment_status.
- It then sends two friendly emails from hello@, each only once: the first within a day of the failure, and a reminder from day 7 to day 12 if the payment is still outstanding. Both link to Stripe's customer portal login. The copy and rules are in supabase/functions/_shared/payment-emails.ts.
- Rollout: the emails are a DRY RUN until the PAYMENT_EMAILS_LIVE secret is set to true. In a dry run nothing is sent, and the admin address gets a nightly list of who would be emailed. Members who were already failing when this was built were marked as handled and are not emailed.
- The Road Block page (/tools/road-block) has an "Is a payment the problem?" block with the same Stripe link, so a locked-out member can fix it without logging in.

How the member fixes it
- Stripe's customer portal login: https://billing.stripe.com/p/login/00gbLyawv9gudgI8ww (also in the member menu as "Update your payment method"). They enter the email on their membership, Stripe sends a code, and they update the card. No login to our site needed.
- Or the Update payment method button in Stripe's own failure email.
- The Stripe-hosted page for their open invoice also works: in Stripe, open the invoice and copy its hosted invoice link. Staff can send it to a member who wants to pay once a new card arrives.
- Paying by bank transfer is possible if Council agrees: once the money arrives, mark the invoice as paid outside Stripe. The card on file is not updated by that, so the next renewal will try the old card again.
- When the payment succeeds, the plan goes back to active and their access returns.

How long they have
- Stripe retries about five times over roughly two weeks, then cancels the subscription by itself. Real example: first failure 27 Nov, cancelled 11 Dec. Stripe's own settings control this; we cannot see them from here.
- So a member who does nothing reaches Stage 2 about 14 days after the first failure.

STAGE 2: THE SUBSCRIPTION IS CANCELLED

Day 0: Memberstack plan flips to CANCELED
- Only a real cancellation triggers this, never a REQUIRES_PAYMENT retry. A member mid-retry is never archived.
- Profile is archived in Webflow (hidden from the public directory, not deleted), and projects are archived.
- Immediate email: "Your MTNS MADE membership has ended". Wording updated 15 Dec 2026: it says this usually follows a payment that could not be taken, reassures them nothing is lost, and gives two steps: log in, then choose a membership. The old Resubscribe button pointed at /members/plans, which does not exist, and has been fixed.

How a lapsed member rejoins
- A cancelled subscription cannot be revived by updating a card. They start a new subscription: log in, then choose a membership on /join/type.
- The signup page recognises a logged-in member with no active plan and shows "Welcome back" with a Continue to payment button, using the plan and billing they clicked. (If they have a failing payment instead, it shows how to update their card, so nobody starts a second subscription.)
- When the new plan goes active, the system restores the profile and projects automatically and sends the "welcome back" email. This has not yet been tested end to end with a real lapsed member.
- Their old unpaid invoice stays open on the cancelled subscription. They should not pay it. Void it when tidying up.

Days 1 to 19: silent period
- No further emails. If they rejoin in this window the daily reconciliation job restores everything.

STAGE 3: FINAL WARNING AND DELETION (currently not running)

Day 20+: final retention warning
- Before sending, we re-check the member's current status directly with Memberstack. If they have already reactivated, nothing is sent.
- One email: "Your profile data will be removed soon", naming the removal date.
- The time it is sent starts the countdown to deletion.

10+ days after the warning: hard delete (re-verified live first)
- Webflow profile and project items, and stored images, are permanently deleted. The database row is marked deleted for our audit trail.
- This does NOT touch the member's Memberstack or Stripe account or billing history.

IMPORTANT: the daily job that sends the Day 20 warning and does the deletion is NOT scheduled right now (only the daily reconcile job runs). So at present nobody is warned or deleted, and archived profiles simply stay archived. Do not tell members a deletion date until a decision has been made to switch it on. The Day 20 email also still links to the old dead /members/plans page and needs its link and copy updated before it is ever used.

OPEN ITEMS
- Decide whether the 20-day and 30-day clean-up job runs at all, and update the Day 20 email before it does.
- After a week of dry-run lists look sensible, set PAYMENT_EMAILS_LIVE=true to start sending the payment-problem emails.
- Test a real rejoin with a lapsed member and check the plan, profile, projects and welcome-back email.
- Memberstack's own settings decide that a failing payment counts as "no paid plan". If that could be changed to allow access during the retry window, members would no longer be locked out; check the plan settings in the Memberstack dashboard.
- A planned Mailchimp lifecycle automation must not send competing emails on the Day 0 or Day 20 touchpoints.
- An exit survey on the Day 0 email is a natural next addition, not yet built.$sop$
WHERE title = 'Member Non-Payment Lifecycle';
