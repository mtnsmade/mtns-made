// Mailchimp audience helper.
// Adds or updates one contact in the MTNS MADE audience and applies tags.
// New contacts are subscribed; an existing contact keeps its status, so
// someone who unsubscribed is never re-subscribed by this helper.

// std crypto adds MD5, which Mailchimp uses for contact ids.
import { crypto as stdCrypto } from 'https://deno.land/std@0.168.0/crypto/mod.ts';

const MAILCHIMP_API_KEY = Deno.env.get('MAILCHIMP_API_KEY') || '';
const MAILCHIMP_SERVER = Deno.env.get('MAILCHIMP_SERVER') || '';
const MAILCHIMP_AUDIENCE_ID = Deno.env.get('MAILCHIMP_AUDIENCE_ID') || '';

export const NEWSLETTER_TAG_MEMBER = 'Members';
export const NEWSLETTER_TAG_WEBSITE = 'Website Signup';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(email: string): boolean {
  return email.length <= 254 && EMAIL_RE.test(email);
}

async function md5Hex(text: string): Promise<string> {
  const digest = await stdCrypto.subtle.digest('MD5', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export interface SubscriberInput {
  email: string;
  firstName?: string;
  lastName?: string;
  tags: string[];
}

export async function upsertSubscriber(input: SubscriberInput): Promise<{ ok: boolean; error?: string }> {
  if (!MAILCHIMP_API_KEY || !MAILCHIMP_SERVER || !MAILCHIMP_AUDIENCE_ID) {
    return { ok: false, error: 'Mailchimp is not configured' };
  }
  const email = input.email.trim().toLowerCase();
  if (!isValidEmail(email)) return { ok: false, error: 'invalid email' };

  const base = `https://${MAILCHIMP_SERVER}.api.mailchimp.com/3.0/lists/${MAILCHIMP_AUDIENCE_ID}/members/${await md5Hex(email)}`;
  const headers = {
    Authorization: `Basic ${btoa(`mtnsmade:${MAILCHIMP_API_KEY}`)}`,
    'Content-Type': 'application/json',
  };

  const mergeFields: Record<string, string> = {};
  if (input.firstName) mergeFields.FNAME = input.firstName.slice(0, 100);
  if (input.lastName) mergeFields.LNAME = input.lastName.slice(0, 100);

  const put = await fetch(base, {
    method: 'PUT',
    headers,
    body: JSON.stringify({ email_address: email, status_if_new: 'subscribed', merge_fields: mergeFields }),
  });
  if (!put.ok) {
    const body = await put.json().catch(() => ({}));
    return { ok: false, error: `${put.status} ${body.title || ''}`.trim() };
  }

  if (input.tags.length > 0) {
    const tag = await fetch(`${base}/tags`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ tags: input.tags.map((name) => ({ name, status: 'active' })) }),
    });
    if (!tag.ok) return { ok: false, error: `tags ${tag.status}` };
  }
  return { ok: true };
}
