/**
 * MTNS MADE - Member Projects
 *
 * The logged-in member's own projects and their category links. The member's
 * Memberstack token (X-Member-Token) is verified server-side; every query is
 * limited to projects owned by that member. Only the fields below can be set
 * by a member: the owner, slug (on create), review state and everything
 * Webflow-related are set here.
 *
 * POST { action: 'list' }
 * POST { action: 'save', id?, fields, categories }   create (no id) or update
 * POST { action: 'delete', id }                      soft delete
 */

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { verifyMember, authErrorResponse } from '../_shared/auth.ts';
import {
  BadRequest, corsHeaders, httpUrl, jsonResponse, ownImageUrl, recordActivity,
  text, uniqueSlug, uuid, uuidList,
} from '../_shared/owner.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const BUCKET = 'project-images';
const MAX_GALLERY = 30;

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return jsonResponse({ error: 'method not allowed' }, 405);

  try {
    const member = await verifyMember(req);
    const body = await req.json().catch(() => ({}));
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const loadOwn = async (id: string) => {
      const { data } = await supabase.from('projects').select('*').eq('id', id).eq('memberstack_id', member.id).eq('is_deleted', false).maybeSingle();
      return data;
    };
    const withCategories = async (project: Record<string, unknown>) => {
      const { data } = await supabase.from('project_sub_directories').select('sub_directory_id').eq('project_id', project.id as string);
      return { ...project, categories: (data || []).map((r: { sub_directory_id: string }) => r.sub_directory_id), gallery_images: project.gallery_images || [] };
    };

    switch (body?.action) {
      case 'list': {
        const { data, error } = await supabase
          .from('projects')
          .select('*, project_sub_directories(sub_directory_id)')
          .eq('memberstack_id', member.id)
          .eq('is_deleted', false)
          .order('display_order', { ascending: true });
        if (error) throw error;
        const projects = (data || []).map((p: Record<string, unknown>) => ({
          ...p,
          categories: ((p.project_sub_directories as { sub_directory_id: string }[]) || []).map((r) => r.sub_directory_id),
          gallery_images: p.gallery_images || [],
        }));
        return jsonResponse({ projects });
      }

      case 'save': {
        const f = body.fields;
        if (!f || typeof f !== 'object' || Array.isArray(f)) throw new BadRequest('fields required');
        const id = uuid(body.id);
        const existing = id ? await loadOwn(id) : null;
        if (id && !existing) return jsonResponse({ error: 'project not found' }, 404);

        // Image URLs this row already holds stay allowed (older projects were
        // imported with addresses outside the member's folder).
        const held = new Set<string>();
        if (existing) {
          for (const k of ['feature_image_url', 'image_one_url', 'image_two_url', 'image_three_url', 'image_four_url', 'image_five_url']) {
            if (typeof existing[k] === 'string') held.add(existing[k] as string);
          }
          if (Array.isArray(existing.gallery_images)) for (const u of existing.gallery_images) if (typeof u === 'string') held.add(u);
        }
        const image = (v: unknown) => {
          const s = text(v, 2000, false, 'image');
          if (!s) return null;
          return held.has(s) ? s : ownImageUrl(s, SUPABASE_URL, BUCKET, member.id);
        };

        const rawGallery = (f as Record<string, unknown>).gallery_images;
        if (rawGallery !== undefined && !Array.isArray(rawGallery)) throw new BadRequest('gallery must be a list');
        const gallery = ((rawGallery as unknown[]) || []).slice(0, MAX_GALLERY).map(image).filter(Boolean);

        const name = text((f as Record<string, unknown>).name, 200, true, 'name') as string;
        const order = Number((f as Record<string, unknown>).display_order);
        const row: Record<string, unknown> = {
          name,
          description: text((f as Record<string, unknown>).description, 20000),
          feature_image_url: image((f as Record<string, unknown>).feature_image_url),
          gallery_images: gallery,
          external_link: httpUrl((f as Record<string, unknown>).external_link),
          showreel_link: httpUrl((f as Record<string, unknown>).showreel_link, 'showreel link'),
          display_order: Number.isInteger(order) && order >= 0 && order < 10000 ? order : 0,
          updated_at: new Date().toISOString(),
        };

        const categories = uuidList(body.categories);
        if (categories.length) {
          const { data: found, error: refError } = await supabase.from('sub_directories').select('id').in('id', categories);
          if (refError) throw refError;
          if ((found || []).length !== categories.length) throw new BadRequest('unknown category');
        }

        let saved: Record<string, unknown>;
        if (existing) {
          const { data, error } = await supabase.from('projects').update(row).eq('id', existing.id).eq('memberstack_id', member.id).select().single();
          if (error) throw error;
          saved = data;
        } else {
          row.memberstack_id = member.id;
          row.slug = await uniqueSlug(supabase, 'projects', name);
          row.is_draft = false;
          row.is_deleted = false;
          const { data, error } = await supabase.from('projects').insert(row).select().single();
          if (error) throw error;
          saved = data;
        }

        const { error: delError } = await supabase.from('project_sub_directories').delete().eq('project_id', saved.id as string);
        if (delError) console.error('member-projects: clearing old categories failed', delError.message);
        if (categories.length) {
          const { error: catError } = await supabase
            .from('project_sub_directories')
            .insert(categories.map((sub_directory_id) => ({ project_id: saved.id, sub_directory_id })));
          if (catError) console.error('member-projects: linking categories failed', catError.message);
        }

        await recordActivity(supabase, member, existing ? 'project_update' : 'project_create', {
          type: 'project', id: saved.id as string, name: saved.name as string, slug: saved.slug as string,
        });
        return jsonResponse({ project: await withCategories(saved) });
      }

      case 'delete': {
        const id = uuid(body.id);
        if (!id) throw new BadRequest('id required');
        const existing = await loadOwn(id);
        if (!existing) return jsonResponse({ error: 'project not found' }, 404);
        const { error } = await supabase
          .from('projects')
          .update({ is_deleted: true, updated_at: new Date().toISOString() })
          .eq('id', id)
          .eq('memberstack_id', member.id);
        if (error) throw error;
        await recordActivity(supabase, member, 'project_delete', { type: 'project', id, name: existing.name as string, slug: existing.slug as string });
        return jsonResponse({ ok: true });
      }

      default:
        return jsonResponse({ error: 'unknown action' }, 400);
    }
  } catch (err) {
    const authResponse = authErrorResponse(err, corsHeaders);
    if (authResponse) return authResponse;
    if (err instanceof BadRequest) return jsonResponse({ error: err.message }, 400);
    const message = err instanceof Error ? err.message : (err as { message?: string })?.message;
    console.error('member-projects error:', message || err);
    if ((err as { code?: string })?.code === '23505') return jsonResponse({ error: 'conflict' }, 409);
    return jsonResponse({ error: 'server error' }, 500);
  }
});
