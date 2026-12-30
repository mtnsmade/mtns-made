/**
 * MTNS MADE - Member Upload
 *
 * Image uploads for a logged-in member. The browser asks this function for a
 * signed upload URL, then sends the file straight to storage with it. The
 * member's Memberstack token (X-Member-Token) is verified server-side, and
 * every path is forced to begin with that member's own id, so a member can
 * only add, list or remove files in their own folder.
 *
 * POST { action: 'sign', bucket, path }     { path, token, publicUrl }
 * POST { action: 'list', bucket }           [{ name }] files in the member's folder
 * POST { action: 'remove', bucket, paths }  remove files in the member's folder
 *
 * `path` is what comes after the member's folder, for example "profile_123.jpg".
 */

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { verifyMember, authErrorResponse } from '../_shared/auth.ts';
import { BadRequest, corsHeaders, jsonResponse } from '../_shared/owner.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';

// Buckets a member may upload to, and whether a re-upload may replace a file.
const BUCKETS: Record<string, { upsert: boolean }> = {
  'member-images': { upsert: true },
  'event-images': { upsert: false },
  'project-images': { upsert: false },
};
const EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'avif', 'heic', 'heif']);
const SEGMENT = /^[A-Za-z0-9._-]{1,80}$/;
const MAX_REMOVE = 50;

function bucketOf(v: unknown): string {
  if (typeof v !== 'string' || !(v in BUCKETS)) throw new BadRequest('bucket not allowed');
  return v;
}

/** A relative path inside the member's folder: plain segments only, no "..". */
function relativePath(v: unknown, requireImage: boolean): string {
  if (typeof v !== 'string' || !v || v.length > 200) throw new BadRequest('path not valid');
  const parts = v.split('/');
  if (parts.length > 4 || !parts.every((p) => SEGMENT.test(p) && p !== '.' && p !== '..' && !p.startsWith('.'))) {
    throw new BadRequest('path not valid');
  }
  if (requireImage) {
    const ext = parts[parts.length - 1].split('.').pop()?.toLowerCase() || '';
    if (!EXTENSIONS.has(ext)) throw new BadRequest('file type not allowed');
  }
  return parts.join('/');
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return jsonResponse({ error: 'method not allowed' }, 405);

  try {
    const member = await verifyMember(req);
    const body = await req.json().catch(() => ({}));
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const folder = member.id; // mem_..., from the verified login

    switch (body?.action) {
      case 'sign': {
        const bucket = bucketOf(body.bucket);
        const path = `${folder}/${relativePath(body.path, true)}`;
        const { data, error } = await supabase.storage.from(bucket).createSignedUploadUrl(path, { upsert: BUCKETS[bucket].upsert });
        if (error || !data) {
          console.error('member-upload sign error:', error?.message);
          return jsonResponse({ error: 'could not prepare upload' }, 500);
        }
        const { data: pub } = supabase.storage.from(bucket).getPublicUrl(path);
        return jsonResponse({ path: data.path, token: data.token, publicUrl: pub.publicUrl });
      }

      case 'list': {
        const bucket = bucketOf(body.bucket);
        const { data, error } = await supabase.storage.from(bucket).list(folder, { limit: 200 });
        if (error) throw error;
        return jsonResponse({ files: (data || []).map((f: { name: string }) => ({ name: f.name })) });
      }

      case 'remove': {
        const bucket = bucketOf(body.bucket);
        if (!Array.isArray(body.paths) || body.paths.length === 0 || body.paths.length > MAX_REMOVE) {
          throw new BadRequest('paths required');
        }
        // Accept either the relative path or the full path starting with the member id.
        const paths = body.paths.map((p: unknown) => {
          const full = typeof p === 'string' && p.startsWith(folder + '/') ? p.slice(folder.length + 1) : p;
          return `${folder}/${relativePath(full, false)}`;
        });
        const { error } = await supabase.storage.from(bucket).remove(paths);
        if (error) throw error;
        return jsonResponse({ ok: true, removed: paths.length });
      }

      default:
        return jsonResponse({ error: 'unknown action' }, 400);
    }
  } catch (err) {
    const authResponse = authErrorResponse(err, corsHeaders);
    if (authResponse) return authResponse;
    if (err instanceof BadRequest) return jsonResponse({ error: err.message }, 400);
    console.error('member-upload error:', err instanceof Error ? err.message : err);
    return jsonResponse({ error: 'server error' }, 500);
  }
});
