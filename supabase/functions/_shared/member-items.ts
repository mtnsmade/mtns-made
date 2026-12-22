/**
 * MTNS MADE - a member's own events and opportunities.
 *
 * Called by manage-event and manage-opportunity for the actions
 * member-list, member-save and member-delete. The caller has already been
 * verified; every query is scoped to that member's Memberstack id, which comes
 * from the verified login and never from the request. A member can only send
 * the fields listed here: the review state (is_draft, is_archived), the owner,
 * the slug on an existing row and everything Webflow-related are set here.
 */

import type { VerifiedMember } from './auth.ts';
import {
  BadRequest, httpUrl, isoDate, jsonResponse, memberDisplayName, notifyAdmins,
  ownImageUrl, recordActivity, text, uniqueSlug, uuid,
} from './owner.ts';
import { OPPORTUNITY_LABELS } from './opportunity-webflow.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || '';

// deno-lint-ignore no-explicit-any
type Db = any;

function fieldsOf(body: Record<string, unknown>): Record<string, unknown> {
  const f = body.fields;
  if (!f || typeof f !== 'object' || Array.isArray(f)) throw new BadRequest('fields required');
  return f as Record<string, unknown>;
}

// An event leaves the site at its end date, but never more than this many days
// from now (same rule the member page used before this moved to the server).
const MAX_EXPIRY_DAYS = 90;

function expiryFor(endOrStart: string | null): string | null {
  if (!endOrStart) return null;
  const end = new Date(endOrStart);
  const maxExpiry = new Date();
  maxExpiry.setDate(maxExpiry.getDate() + MAX_EXPIRY_DAYS);
  return (end > maxExpiry ? maxExpiry : end).toISOString();
}

// ---------------------------------------------------------------- events

export async function handleMemberEvent(supabase: Db, member: VerifiedMember, body: Record<string, unknown>): Promise<Response> {
  switch (body.action) {
    case 'member-list': {
      const { data, error } = await supabase
        .from('events')
        .select('*')
        .eq('memberstack_id', member.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return jsonResponse({ success: true, events: data || [] });
    }

    case 'member-save': {
      const f = fieldsOf(body);
      const id = uuid(body.id);
      let existing: { id: string; slug: string; feature_image_url: string | null; memberstack_id: string } | null = null;
      if (id) {
        const { data } = await supabase
          .from('events')
          .select('id, slug, feature_image_url, memberstack_id')
          .eq('id', id)
          .maybeSingle();
        if (!data || data.memberstack_id !== member.id) return jsonResponse({ success: false, error: 'Event not found' }, 404);
        existing = data;
      }

      const name = text(f.name, 200, true, 'name') as string;
      const dateStart = isoDate(f.date_start, 'start date');
      const dateEnd = isoDate(f.date_end, 'end date');
      const row: Record<string, unknown> = {
        name,
        date_start: dateStart,
        date_end: dateEnd,
        date_expiry: expiryFor(dateEnd || dateStart),
        time_display: text(f.time_display, 100),
        location_name: text(f.location_name, 200),
        location_address: text(f.location_address, 300),
        suburb_id: uuid(f.suburb_id, 'suburb'),
        description: text(f.description, 10000),
        feature_image_url: ownImageUrl(f.feature_image_url, SUPABASE_URL, 'event-images', member.id, existing?.feature_image_url ?? null),
        rsvp_link: httpUrl(f.rsvp_link, 'RSVP link'),
        eventbrite_id: text(f.eventbrite_id, 100),
        // Server-managed
        memberstack_id: member.id,
        member_contact_email: member.email || null,
        is_draft: true,      // Stays a draft until an admin approves
        is_archived: false,  // Clears a rejection when the member resubmits
        updated_at: new Date().toISOString(),
      };

      let saved;
      if (existing) {
        const { data, error } = await supabase.from('events').update(row).eq('id', existing.id).eq('memberstack_id', member.id).select().single();
        if (error) throw error;
        saved = data;
      } else {
        row.slug = await uniqueSlug(supabase, 'events', name);
        const { data, error } = await supabase.from('events').insert(row).select().single();
        if (error) throw error;
        saved = data;
      }

      await recordActivity(supabase, member, existing ? 'event_update' : 'event_submit', { type: 'event', id: saved.id, name: saved.name, slug: saved.slug });

      if (body.submitForReview === true) {
        await notifyAdmins(SUPABASE_URL, 'notify-event-submission', {
          eventName: saved.name,
          eventDate: saved.date_start
            ? new Date(saved.date_start).toLocaleDateString('en-AU', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
            : null,
          memberName: memberDisplayName(member),
          memberEmail: member.email || '',
          isUpdate: !!existing,
        });
      }
      return jsonResponse({ success: true, event: saved });
    }

    case 'member-delete': {
      const id = uuid(body.id);
      if (!id) throw new BadRequest('id required');
      const { data: ev } = await supabase
        .from('events')
        .select('id, name, slug, webflow_id, memberstack_id')
        .eq('id', id)
        .maybeSingle();
      if (!ev || ev.memberstack_id !== member.id) return jsonResponse({ success: false, error: 'Event not found' }, 404);
      // Archive first so a published event leaves the live site, as before.
      if (ev.webflow_id) {
        await supabase.from('events').update({ is_archived: true, updated_at: new Date().toISOString() }).eq('id', ev.id);
      }
      const { error } = await supabase.from('events').delete().eq('id', ev.id).eq('memberstack_id', member.id);
      if (error) throw error;
      await recordActivity(supabase, member, 'event_delete', { type: 'event', id: ev.id, name: ev.name, slug: null });
      return jsonResponse({ success: true });
    }
  }
  return jsonResponse({ success: false, error: 'Unknown action' }, 400);
}

// ---------------------------------------------------------- opportunities

const OPPORTUNITY_TYPES = new Set(Object.keys(OPPORTUNITY_LABELS));

export async function handleMemberOpportunity(
  supabase: Db,
  member: VerifiedMember,
  body: Record<string, unknown>,
  // Removes a published opportunity from Webflow (supplied by manage-opportunity).
  removeFromWebflow?: (opp: { id: string; webflow_id: string }) => Promise<void>,
  // Takes an edited opportunity off the live page until it is approved again.
  unpublishFromWebflow?: (opp: { id: string; webflow_id: string }) => Promise<void>,
): Promise<Response> {
  switch (body.action) {
    case 'member-list': {
      const { data, error } = await supabase
        .from('opportunities')
        .select('*')
        .eq('memberstack_id', member.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return jsonResponse({ success: true, opportunities: data || [] });
    }

    case 'member-save': {
      const f = fieldsOf(body);
      const id = uuid(body.id);
      let existing: { id: string; memberstack_id: string } | null = null;
      if (id) {
        const { data } = await supabase.from('opportunities').select('id, memberstack_id').eq('id', id).maybeSingle();
        if (!data || data.memberstack_id !== member.id) return jsonResponse({ success: false, error: 'Opportunity not found' }, 404);
        existing = data;
      }

      const name = text(f.name, 200, true, 'name') as string;
      const type = text(f.opportunity_type, 50);
      if (type && !OPPORTUNITY_TYPES.has(type)) {
        // Unknown types are kept off the live table rather than guessed at.
        throw new BadRequest('opportunity type is not valid');
      }
      const row: Record<string, unknown> = {
        name,
        opportunity_type: type,
        organization: text(f.organization, 200),
        description: text(f.description, 10000),
        budget: text(f.budget, 200),
        criteria: text(f.criteria, 5000),
        how_to_apply: text(f.how_to_apply, 5000),
        opportunity_url: httpUrl(f.opportunity_url, 'link'),
        closing_date: isoDate(f.closing_date, 'closing date', false),
        suburb_id: uuid(f.suburb_id, 'suburb'),
        is_remote: f.is_remote === true,
        // Server-managed
        memberstack_id: member.id,
        member_contact_email: member.email || null,
        is_draft: true,
        is_archived: false,
        updated_at: new Date().toISOString(),
      };

      let saved;
      if (existing) {
        const { data, error } = await supabase.from('opportunities').update(row).eq('id', existing.id).eq('memberstack_id', member.id).select().single();
        if (error) throw error;
        saved = data;
        if (saved.webflow_id && unpublishFromWebflow) await unpublishFromWebflow(saved);
      } else {
        row.slug = await uniqueSlug(supabase, 'opportunities', name);
        const { data, error } = await supabase.from('opportunities').insert(row).select().single();
        if (error) throw error;
        saved = data;
      }

      if (body.notifyAdmin !== false) {
        await notifyAdmins(SUPABASE_URL, 'notify-opportunity-submission', {
          opportunityName: saved.name,
          opportunityType: OPPORTUNITY_LABELS[saved.opportunity_type] || '',
          memberName: memberDisplayName(member),
          memberEmail: member.email || '',
          isUpdate: !!existing,
        });
      }
      return jsonResponse({ success: true, opportunity: saved });
    }

    case 'member-delete': {
      const id = uuid(body.id);
      if (!id) throw new BadRequest('id required');
      const { data: opp } = await supabase
        .from('opportunities')
        .select('id, webflow_id, memberstack_id')
        .eq('id', id)
        .maybeSingle();
      if (!opp || opp.memberstack_id !== member.id) return jsonResponse({ success: false, error: 'Opportunity not found' }, 404);
      if (opp.webflow_id) {
        if (removeFromWebflow) await removeFromWebflow(opp);
        await supabase.from('opportunities').update({ is_archived: true, updated_at: new Date().toISOString() }).eq('id', opp.id);
      }
      const { error } = await supabase.from('opportunities').delete().eq('id', opp.id).eq('memberstack_id', member.id);
      if (error) throw error;
      return jsonResponse({ success: true });
    }
  }
  return jsonResponse({ success: false, error: 'Unknown action' }, 400);
}
