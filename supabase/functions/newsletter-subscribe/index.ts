// Supabase Edge Function: newsletter-subscribe
// Public. The site footer newsletter form posts here; the address is added to
// the MTNS MADE Mailchimp audience with the "Website Signup" tag.
// Spam guards: allowed site origins only, a hidden honeypot field, and a limit
// on sign-ups per address and per connection (newsletter_signups table).
// The reply is the same for new and existing addresses.

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { upsertSubscriber, isValidEmail, NEWSLETTER_TAG_WEBSITE } from '../_shared/mailchimp.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';

const ALLOWED_ORIGINS = [
  'https://www.mtnsmade.com.au',
  'https://mtnsmade.com.au',
  'https://www.mtnsmade.com',
  'https://mtnsmade.com',
  'https://mtns-made.webflow.io',
];

const PER_ADDRESS_PER_DAY = 3;
const PER_CONNECTION_PER_HOUR = 10;

function corsFor(origin: string | null): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  };
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

serve(async (req) => {
  const origin = req.headers.get('Origin');
  const cors = corsFor(origin);
  const reply = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply({ error: 'method not allowed' }, 405);
  if (!origin || !ALLOWED_ORIGINS.includes(origin)) return reply({ error: 'not allowed' }, 403);

  try {
    const body = await req.json().catch(() => ({}));
    // Honeypot: a hidden field people never fill in. Answer as if it worked.
    if (typeof body.website === 'string' && body.website.trim() !== '') return reply({ ok: true });

    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (!isValidEmail(email)) return reply({ error: 'Please enter a valid email address.' }, 400);

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const emailHash = await sha256Hex(email);
    const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim();
    const ipHash = ip ? await sha256Hex(ip) : null;

    const dayAgo = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const hourAgo = new Date(Date.now() - 3600 * 1000).toISOString();
    const { count: byAddress } = await supabase
      .from('newsletter_signups').select('id', { count: 'exact', head: true })
      .eq('email_hash', emailHash).gte('created_at', dayAgo);
    let byConnection = 0;
    if (ipHash) {
      const { count } = await supabase
        .from('newsletter_signups').select('id', { count: 'exact', head: true })
        .eq('ip_hash', ipHash).gte('created_at', hourAgo);
      byConnection = count || 0;
    }
    if ((byAddress || 0) >= PER_ADDRESS_PER_DAY || byConnection >= PER_CONNECTION_PER_HOUR) {
      return reply({ error: 'Too many sign-ups. Please try again later.' }, 429);
    }

    const result = await upsertSubscriber({ email, tags: [NEWSLETTER_TAG_WEBSITE] });
    await supabase.from('newsletter_signups').insert({
      email_hash: emailHash,
      ip_hash: ipHash,
      source: 'footer',
      ok: result.ok,
    });
    if (!result.ok) {
      console.error('newsletter-subscribe: Mailchimp error:', result.error);
      return reply({ error: 'Sorry, we could not sign you up just now.' }, 502);
    }
    return reply({ ok: true });
  } catch (err) {
    console.error('newsletter-subscribe error:', err);
    return reply({ error: 'Sorry, we could not sign you up just now.' }, 500);
  }
});
