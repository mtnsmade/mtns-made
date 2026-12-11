// Supabase Edge Function: Data Consistency Check
// Compares member data across Memberstack, Supabase, and Webflow
// Can be triggered manually or via cron job

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { requireInternal, authErrorResponse } from '../_shared/auth.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { sendEmail, FROM_SUPPORT } from '../_shared/gmail.ts';
import { hasActivePlan, resolveMembershipTypeId, getMembershipPaymentState, PAYMENT_GRACE_DAYS } from '../_shared/memberstack.ts';

// Environment variables
const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const MEMBERSTACK_API_KEY = Deno.env.get('MEMBERSTACK_API_KEY') || '';
const WEBFLOW_API_TOKEN = Deno.env.get('WEBFLOW_API_TOKEN') || '';
const ADMIN_EMAIL = Deno.env.get('ADMIN_EMAIL') || 'support@mtnsmade.com.au';

// Webflow config
const WEBFLOW_API_BASE = 'https://api.webflow.com/v2';
const WEBFLOW_MEMBERS_COLLECTION_ID = '64a938756620ae4bee88df34';

// CORS headers
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

// Types
interface MemberstackMember {
  id: string;
  auth: {
    email: string;
  };
  customFields?: {
    'first-name'?: string;
    'last-name'?: string;
    'webflow-member-id'?: string;
    'onboarding-complete'?: string | boolean;
    'membership-type'?: string;
  };
  planConnections?: Array<{
    status: string;
    planName?: string;
  }>;
}

interface SupabaseMember {
  id: string;
  memberstack_id: string;
  webflow_id: string | null;
  email: string | null;
  name: string | null;
  subscription_status: string;
  profile_complete: boolean;
  is_deleted: boolean;
}

interface WebflowMember {
  id: string;
  fieldData: {
    'memberstack-id'?: string;
    'email-address'?: string;
    name?: string;
  };
  isArchived?: boolean;
  isDraft?: boolean;
}

// Minimal shape shared by opportunities/events/projects for the "should be
// live in Webflow but webflow_id is null" check - a row that's approved
// (not draft), not archived, and (where the table has the column) not
// deleted, but never actually made it into Webflow. This is the general
// version of the specific bug behind the Propel Projects incident: a
// content-type's own approve/create flow silently failed its Webflow sync
// but still marked the record as approved.
interface ContentSyncRecord {
  id: string;
  name: string;
  is_draft: boolean;
  is_archived: boolean;
  is_deleted?: boolean;
  webflow_id: string | null;
}

interface ConsistencyIssue {
  type: 'missing_supabase' | 'missing_webflow' | 'orphaned_supabase' | 'orphaned_webflow' | 'status_mismatch' | 'profile_mismatch' | 'missing_webflow_content' | 'payment_failing' | 'checkout_not_completed';
  severity: 'critical' | 'warning' | 'info';
  memberstackId?: string;
  supabaseId?: string;
  webflowId?: string;
  email?: string;
  contentType?: 'opportunity' | 'event' | 'project';
  details: string;
}

interface ConsistencyReport {
  timestamp: string;
  summary: {
    memberstack_total: number;
    supabase_total: number;
    webflow_total: number;
    issues_critical: number;
    issues_warning: number;
    issues_info: number;
  };
  breakdown: {
    memberstack: {
      total: number;
      active: number;
      lapsed: number;
    };
    supabase: {
      total: number;
      active: number;
      lapsed: number;
      deleted: number;
      profile_complete: number;
      profile_incomplete: number;
    };
    webflow: {
      total: number;
      published: number;
      archived: number;
      draft: number;
    };
    expected: {
      should_be_in_webflow: number;      // Active + profile complete
      should_be_archived: number;         // Lapsed with webflow_id
      correctly_published: number;        // Actually published and should be
      correctly_archived: number;         // Actually archived and should be
    };
  };
  issues: ConsistencyIssue[];
}

// Initialize Supabase client
function getSupabaseClient() {
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
}

// Fetch all members from Memberstack
async function fetchMemberstackMembers(): Promise<MemberstackMember[]> {
  if (!MEMBERSTACK_API_KEY) {
    console.log('MEMBERSTACK_API_KEY not configured');
    return [];
  }

  const allMembers: MemberstackMember[] = [];
  let hasNextPage = true;
  let endCursor: string | undefined;

  while (hasNextPage) {
    const url = new URL('https://admin.memberstack.com/members');
    url.searchParams.set('limit', '100');
    if (endCursor) {
      url.searchParams.set('after', endCursor);
    }

    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        'X-API-KEY': MEMBERSTACK_API_KEY,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Memberstack API error:', response.status, errorText);
      throw new Error(`Memberstack API error: ${response.status}`);
    }

    const data = await response.json();
    const members = data.data || [];
    allMembers.push(...members);

    console.log(`Fetched page with ${members.length} members, total so far: ${allMembers.length}`);

    // Memberstack 2.0 uses hasNextPage and endCursor for pagination
    if (data.hasNextPage && members.length > 0) {
      // Use endCursor if provided, otherwise fall back to last member ID
      endCursor = data.endCursor || members[members.length - 1].id;
    } else {
      hasNextPage = false;
    }
  }

  console.log(`Fetched ${allMembers.length} total members from Memberstack`);
  return allMembers;
}

// Fetch all members from Supabase
async function fetchSupabaseMembers(): Promise<SupabaseMember[]> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('members')
    .select('id, memberstack_id, webflow_id, email, name, subscription_status, profile_complete, is_deleted');

  if (error) {
    console.error('Supabase query error:', error);
    throw error;
  }

  console.log(`Fetched ${data?.length || 0} members from Supabase`);
  return data || [];
}

// Fetch all members from Webflow
async function fetchWebflowMembers(): Promise<WebflowMember[]> {
  if (!WEBFLOW_API_TOKEN) {
    console.log('WEBFLOW_API_TOKEN not configured');
    return [];
  }

  const allItems: WebflowMember[] = [];
  let offset = 0;
  const limit = 100;
  let hasMore = true;

  while (hasMore) {
    const response = await fetch(
      `${WEBFLOW_API_BASE}/collections/${WEBFLOW_MEMBERS_COLLECTION_ID}/items?limit=${limit}&offset=${offset}`,
      {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${WEBFLOW_API_TOKEN}`,
          'accept': 'application/json',
        },
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Webflow API error:', response.status, errorText);
      throw new Error(`Webflow API error: ${response.status}`);
    }

    const data = await response.json();
    const items = data.items || [];
    allItems.push(...items);

    // Check for more pages
    if (items.length < limit) {
      hasMore = false;
    } else {
      offset += limit;
    }
  }

  console.log(`Fetched ${allItems.length} members from Webflow`);
  return allItems;
}

// Check if a Memberstack member is active (has active or trialing plan)
function isMemberstackActive(member: MemberstackMember): boolean {
  return hasActivePlan(member.planConnections);
}

// Fetch rows from opportunities/events/projects that are approved (not
// draft), not archived, and (where the table has the column) not deleted,
// but have no webflow_id - i.e. should be live on the site but silently
// never made it to Webflow. Generalizes the specific Propel Projects
// incident (manage-opportunity's approve flow reporting success even when
// its own Webflow sync failed) into an ongoing check across all synced
// content types, not just opportunities.
async function fetchContentSyncIssues(
  table: 'opportunities' | 'events' | 'projects',
  contentType: 'opportunity' | 'event' | 'project'
): Promise<ConsistencyIssue[]> {
  const supabase = getSupabaseClient();
  const hasIsDeleted = table === 'projects';

  let query = supabase
    .from(table)
    .select('id, name, is_draft, is_archived, webflow_id' + (hasIsDeleted ? ', is_deleted' : ''))
    .eq('is_draft', false)
    .eq('is_archived', false)
    .is('webflow_id', null);

  if (hasIsDeleted) {
    query = query.eq('is_deleted', false);
  }

  const { data, error } = await query;

  if (error) {
    console.error(`Error checking ${table} for missing Webflow sync:`, error);
    return [];
  }

  return (data || []).map((record: ContentSyncRecord) => ({
    type: 'missing_webflow_content' as const,
    severity: 'critical' as const,
    supabaseId: record.id,
    contentType,
    details: `Approved ${contentType} "${record.name}" has no webflow_id - never synced to Webflow`,
  }));
}

// Run consistency check
async function runConsistencyCheck(): Promise<ConsistencyReport> {
  console.log('Starting consistency check...');

  // Fetch data from all three systems
  const [memberstackMembers, supabaseMembers, webflowMembers] = await Promise.all([
    fetchMemberstackMembers(),
    fetchSupabaseMembers(),
    fetchWebflowMembers(),
  ]);

  // Build lookup maps
  const supabaseByMemberstackId = new Map<string, SupabaseMember>();
  const supabaseByWebflowId = new Map<string, SupabaseMember>();

  for (const member of supabaseMembers) {
    if (member.memberstack_id) {
      supabaseByMemberstackId.set(member.memberstack_id, member);
    }
    if (member.webflow_id) {
      supabaseByWebflowId.set(member.webflow_id, member);
    }
  }

  const webflowByMemberstackId = new Map<string, WebflowMember>();
  const webflowById = new Map<string, WebflowMember>();

  for (const item of webflowMembers) {
    webflowById.set(item.id, item);
    const msId = item.fieldData?.['memberstack-id'];
    if (msId) {
      webflowByMemberstackId.set(msId, item);
    }
  }

  // When each currently payment-failing member's payment started failing
  // (service-role-only table, maintained by the webhook and the daily
  // subscription-reconcile).
  const paymentFailingSince = new Map<string, string>();
  const { data: paymentRows, error: paymentRowsError } = await getSupabaseClient()
    .from('member_payment_status')
    .select('memberstack_id, payment_failing_since');
  if (paymentRowsError) console.error('Could not load member_payment_status:', paymentRowsError.message);
  for (const row of paymentRows || []) paymentFailingSince.set(row.memberstack_id, row.payment_failing_since);

  const issues: ConsistencyIssue[] = [];

  // 1. Check Memberstack members exist in Supabase
  for (const msMember of memberstackMembers) {
    const isActive = isMemberstackActive(msMember);
    const supabaseMember = supabaseByMemberstackId.get(msMember.id);

    if (!supabaseMember) {
      // Active Memberstack member not in Supabase — create the missing record
      if (isActive) {
        try {
          const membershipTypeId = await resolveMembershipTypeId(getSupabaseClient(), msMember);
          const { error: insertError } = await getSupabaseClient().from('members').insert({
            memberstack_id: msMember.id,
            email: msMember.auth?.email || null,
            first_name: msMember.customFields?.['first-name'] || null,
            last_name: msMember.customFields?.['last-name'] || null,
            subscription_status: 'active',
            membership_type_id: membershipTypeId,
            profile_complete: false,
            is_deleted: false,
          });
          if (insertError) {
            console.error('Auto-fix failed for missing Supabase member:', msMember.id, insertError);
            issues.push({
              type: 'missing_supabase',
              severity: 'critical',
              memberstackId: msMember.id,
              email: msMember.auth?.email,
              details: `Active Memberstack member not found in Supabase (auto-fix failed: ${insertError.message})`,
            });
          } else {
            console.log('Auto-fix: created missing Supabase record for', msMember.id);
            issues.push({
              type: 'missing_supabase',
              severity: 'info',
              memberstackId: msMember.id,
              email: msMember.auth?.email,
              details: `Active Memberstack member was missing from Supabase — record created automatically`,
            });
          }
        } catch (err) {
          console.error('Auto-fix exception for missing Supabase member:', msMember.id, err);
          issues.push({
            type: 'missing_supabase',
            severity: 'critical',
            memberstackId: msMember.id,
            email: msMember.auth?.email,
            details: `Active Memberstack member not found in Supabase (auto-fix exception)`,
          });
        }
      }
      continue;
    }

    // Check status consistency
    if (isActive && supabaseMember.subscription_status === 'lapsed') {
      issues.push({
        type: 'status_mismatch',
        severity: 'warning',
        memberstackId: msMember.id,
        supabaseId: supabaseMember.id,
        email: msMember.auth?.email,
        details: `Memberstack shows ACTIVE but Supabase shows lapsed`,
      });
    } else if (!isActive && supabaseMember.subscription_status === 'active' && !supabaseMember.is_deleted) {
      if (getMembershipPaymentState(msMember.planConnections) === 'payment_failing') {
        // Not a mismatch: Stripe is retrying the card, and the Non-Payment
        // Lifecycle SOP deliberately keeps the member visible meanwhile.
        // Reported as its own category so it doesn't read as a sync fault.
        const since = paymentFailingSince.get(msMember.id);
        const day = since ? Math.floor((Date.now() - new Date(since).getTime()) / 86_400_000) + 1 : null;
        issues.push({
          type: 'payment_failing',
          severity: 'info',
          memberstackId: msMember.id,
          supabaseId: supabaseMember.id,
          email: msMember.auth?.email,
          details: since
            ? `Payment failing since ${since.slice(0, 10)} (day ${day} of ${PAYMENT_GRACE_DAYS}) - card being retried, profile intentionally still visible`
            : `Payment failing (start date not yet recorded) - card being retried, profile intentionally still visible`,
        });
      } else if (!(msMember.planConnections || []).length && !supabaseMember.profile_complete && !supabaseMember.webflow_id) {
        // Signed up but never paid. Supabase keeps these 'active' on purpose:
        // abandoned-signup-reminder finds them by that status and sends the
        // "finish signing up" email. Nothing is public, so nothing to fix.
        issues.push({
          type: 'checkout_not_completed',
          severity: 'info',
          memberstackId: msMember.id,
          supabaseId: supabaseMember.id,
          email: msMember.auth?.email,
          details: `Signed up but never completed checkout (no plan). Covered by the abandoned-signup reminder; no fix needed`,
        });
      } else {
        issues.push({
          type: 'status_mismatch',
          severity: 'warning',
          memberstackId: msMember.id,
          supabaseId: supabaseMember.id,
          email: msMember.auth?.email,
          details: `Memberstack shows inactive but Supabase shows active`,
        });
      }
    }

    // Check Webflow consistency for active, profile-complete members
    if (isActive && supabaseMember.profile_complete && !supabaseMember.webflow_id) {
      issues.push({
        type: 'missing_webflow',
        severity: 'critical',
        memberstackId: msMember.id,
        supabaseId: supabaseMember.id,
        email: msMember.auth?.email,
        details: `Active member with complete profile missing from Webflow`,
      });
    }

    // Check Webflow record exists if we have a webflow_id
    if (supabaseMember.webflow_id) {
      const webflowMember = webflowById.get(supabaseMember.webflow_id);
      if (!webflowMember) {
        issues.push({
          type: 'missing_webflow',
          severity: 'critical',
          memberstackId: msMember.id,
          supabaseId: supabaseMember.id,
          webflowId: supabaseMember.webflow_id,
          email: msMember.auth?.email,
          details: `Supabase references Webflow ID that doesn't exist`,
        });
      } else {
        // Check archive status consistency
        if (isActive && !supabaseMember.is_deleted && webflowMember.isArchived) {
          issues.push({
            type: 'status_mismatch',
            severity: 'warning',
            memberstackId: msMember.id,
            supabaseId: supabaseMember.id,
            webflowId: supabaseMember.webflow_id,
            email: msMember.auth?.email,
            details: `Active member is archived in Webflow`,
          });
        }
      }
    }
  }

  // 2. Check for orphaned Supabase records (not in Memberstack)
  const memberstackIds = new Set(memberstackMembers.map(m => m.id));

  for (const supabaseMember of supabaseMembers) {
    if (supabaseMember.is_deleted) continue; // Skip deleted members

    if (!memberstackIds.has(supabaseMember.memberstack_id)) {
      issues.push({
        type: 'orphaned_supabase',
        severity: 'info',
        memberstackId: supabaseMember.memberstack_id,
        supabaseId: supabaseMember.id,
        email: supabaseMember.email || undefined,
        details: `Supabase member not found in Memberstack (may have been deleted)`,
      });
    }
  }

  // 3. Check for orphaned Webflow records
  for (const webflowMember of webflowMembers) {
    if (webflowMember.isArchived) continue; // Skip archived

    const msId = webflowMember.fieldData?.['memberstack-id'];
    if (msId && !memberstackIds.has(msId)) {
      issues.push({
        type: 'orphaned_webflow',
        severity: 'warning',
        memberstackId: msId,
        webflowId: webflowMember.id,
        email: webflowMember.fieldData?.['email-address'],
        details: `Webflow member not found in Memberstack (should be archived)`,
      });
    }
  }

  // Calculate detailed breakdowns
  const activeMemberstackMembers = memberstackMembers.filter(m => isMemberstackActive(m));
  const lapsedMemberstackMembers = memberstackMembers.filter(m => !isMemberstackActive(m));

  const activeSupabaseMembers = supabaseMembers.filter(m => m.subscription_status === 'active' && !m.is_deleted);
  const lapsedSupabaseMembers = supabaseMembers.filter(m => m.subscription_status === 'lapsed' && !m.is_deleted);
  const deletedSupabaseMembers = supabaseMembers.filter(m => m.is_deleted);
  const profileCompleteMembers = supabaseMembers.filter(m => m.profile_complete && !m.is_deleted);
  const profileIncompleteMembers = supabaseMembers.filter(m => !m.profile_complete && !m.is_deleted);

  const publishedWebflowMembers = webflowMembers.filter(m => !m.isArchived && !m.isDraft);
  const archivedWebflowMembers = webflowMembers.filter(m => m.isArchived);
  const draftWebflowMembers = webflowMembers.filter(m => m.isDraft && !m.isArchived);

  // Calculate expected vs actual
  const shouldBeInWebflow = supabaseMembers.filter(m =>
    m.subscription_status === 'active' && m.profile_complete && !m.is_deleted
  );
  const shouldBeArchived = supabaseMembers.filter(m =>
    m.webflow_id && (m.subscription_status === 'lapsed' || m.is_deleted)
  );

  // Check how many are correctly published/archived
  let correctlyPublished = 0;
  let correctlyArchived = 0;

  for (const member of shouldBeInWebflow) {
    if (member.webflow_id) {
      const wfMember = webflowById.get(member.webflow_id);
      if (wfMember && !wfMember.isArchived && !wfMember.isDraft) {
        correctlyPublished++;
      }
    }
  }

  for (const member of shouldBeArchived) {
    if (member.webflow_id) {
      const wfMember = webflowById.get(member.webflow_id);
      if (wfMember && wfMember.isArchived) {
        correctlyArchived++;
      }
    }
  }

  // Check opportunities/events/projects for approved-but-never-synced rows
  const [opportunitySyncIssues, eventSyncIssues, projectSyncIssues] = await Promise.all([
    fetchContentSyncIssues('opportunities', 'opportunity'),
    fetchContentSyncIssues('events', 'event'),
    fetchContentSyncIssues('projects', 'project'),
  ]);
  issues.push(...opportunitySyncIssues, ...eventSyncIssues, ...projectSyncIssues);

  // Build report
  const report: ConsistencyReport = {
    timestamp: new Date().toISOString(),
    summary: {
      memberstack_total: memberstackMembers.length,
      supabase_total: supabaseMembers.length,
      webflow_total: webflowMembers.length,
      issues_critical: issues.filter(i => i.severity === 'critical').length,
      issues_warning: issues.filter(i => i.severity === 'warning').length,
      issues_info: issues.filter(i => i.severity === 'info').length,
    },
    breakdown: {
      memberstack: {
        total: memberstackMembers.length,
        active: activeMemberstackMembers.length,
        lapsed: lapsedMemberstackMembers.length,
      },
      supabase: {
        total: supabaseMembers.length,
        active: activeSupabaseMembers.length,
        lapsed: lapsedSupabaseMembers.length,
        deleted: deletedSupabaseMembers.length,
        profile_complete: profileCompleteMembers.length,
        profile_incomplete: profileIncompleteMembers.length,
      },
      webflow: {
        total: webflowMembers.length,
        published: publishedWebflowMembers.length,
        archived: archivedWebflowMembers.length,
        draft: draftWebflowMembers.length,
      },
      expected: {
        should_be_in_webflow: shouldBeInWebflow.length,
        should_be_archived: shouldBeArchived.length,
        correctly_published: correctlyPublished,
        correctly_archived: correctlyArchived,
      },
    },
    issues,
  };

  console.log('Consistency check complete:', report.summary);

  return report;
}

// Save report to Supabase
async function saveReport(report: ConsistencyReport): Promise<void> {
  const supabase = getSupabaseClient();

  const { error } = await supabase
    .from('consistency_reports')
    .insert({
      report_data: report,
      memberstack_count: report.summary.memberstack_total,
      supabase_count: report.summary.supabase_total,
      webflow_count: report.summary.webflow_total,
      critical_issues: report.summary.issues_critical,
      warning_issues: report.summary.issues_warning,
      info_issues: report.summary.issues_info,
    });

  if (error) {
    console.error('Error saving report:', error);
    // Don't throw - report still succeeded
  } else {
    console.log('Report saved to database');
  }
}

// Send email alert if there are critical issues
async function sendAlertEmail(report: ConsistencyReport): Promise<void> {
  const paymentFailingIssues = report.issues.filter(i => i.type === 'payment_failing');

  // Only send if there are critical or warning issues, or payments failing.
  // Payment-failing members used to arrive here as "Memberstack shows inactive"
  // warnings; now they're info, so they're checked explicitly to keep them
  // visible rather than silently dropping out of the email.
  if (report.summary.issues_critical === 0 && report.summary.issues_warning === 0 && paymentFailingIssues.length === 0) {
    console.log('No critical/warning issues or failing payments, skipping alert email');
    return;
  }

  const criticalIssues = report.issues.filter(i => i.severity === 'critical');
  const warningIssues = report.issues.filter(i => i.severity === 'warning');

  const paymentFailingRows = paymentFailingIssues.map(issue => `
    <tr>
      <td style="padding: 8px; border: 1px solid #ddd;">${issue.email || issue.memberstackId || 'N/A'}</td>
      <td style="padding: 8px; border: 1px solid #ddd;">${issue.details}</td>
    </tr>
  `).join('');

  const issueRows = [...criticalIssues, ...warningIssues].slice(0, 20).map(issue => `
    <tr>
      <td style="padding: 8px; border: 1px solid #ddd;">${issue.severity === 'critical' ? '🔴' : '🟡'} ${issue.severity}</td>
      <td style="padding: 8px; border: 1px solid #ddd;">${issue.email || issue.memberstackId || issue.contentType || 'N/A'}</td>
      <td style="padding: 8px; border: 1px solid #ddd;">${issue.details}</td>
    </tr>
  `).join('');

  const b = report.breakdown;

  const emailHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>MTNS MADE - Data Consistency Alert</title>
</head>
<body style="font-family: Arial, sans-serif; margin: 0; padding: 20px; background: #f5f5f5;">
  <div style="max-width: 800px; margin: 0 auto; background: #fff; border-radius: 8px; overflow: hidden;">
    <div style="background: #1a1a1a; color: #fff; padding: 20px; text-align: center;">
      <h1 style="margin: 0; font-size: 20px;">Data Consistency Alert</h1>
    </div>
    <div style="padding: 20px;">

      <!-- Issues Summary -->
      <div style="display: flex; gap: 20px; margin-bottom: 24px;">
        <div style="flex: 1; padding: 16px; background: ${report.summary.issues_critical > 0 ? '#ffebee' : '#e8f5e9'}; border-radius: 8px; text-align: center;">
          <div style="font-size: 28px; font-weight: bold; color: ${report.summary.issues_critical > 0 ? '#d32f2f' : '#2e7d32'};">${report.summary.issues_critical}</div>
          <div style="font-size: 12px; color: #666;">Critical</div>
        </div>
        <div style="flex: 1; padding: 16px; background: ${report.summary.issues_warning > 0 ? '#fff3e0' : '#e8f5e9'}; border-radius: 8px; text-align: center;">
          <div style="font-size: 28px; font-weight: bold; color: ${report.summary.issues_warning > 0 ? '#f57c00' : '#2e7d32'};">${report.summary.issues_warning}</div>
          <div style="font-size: 12px; color: #666;">Warnings</div>
        </div>
        <div style="flex: 1; padding: 16px; background: #e3f2fd; border-radius: 8px; text-align: center;">
          <div style="font-size: 28px; font-weight: bold; color: #1976d2;">${report.summary.issues_info}</div>
          <div style="font-size: 12px; color: #666;">Info</div>
        </div>
      </div>

      <!-- Memberstack Breakdown -->
      <h2 style="margin-top: 0; font-size: 16px; border-bottom: 2px solid #1a1a1a; padding-bottom: 8px;">Memberstack (Source of Truth)</h2>
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
        <tr>
          <td style="padding: 8px; background: #f9f9f9;">Total Members</td>
          <td style="padding: 8px; background: #f9f9f9; text-align: right;"><strong>${b.memberstack.total}</strong></td>
        </tr>
        <tr>
          <td style="padding: 8px; padding-left: 24px; color: #2e7d32;">↳ Active subscriptions</td>
          <td style="padding: 8px; text-align: right; color: #2e7d32;"><strong>${b.memberstack.active}</strong></td>
        </tr>
        <tr>
          <td style="padding: 8px; padding-left: 24px; color: #9e9e9e;">↳ Lapsed/cancelled</td>
          <td style="padding: 8px; text-align: right; color: #9e9e9e;"><strong>${b.memberstack.lapsed}</strong></td>
        </tr>
      </table>

      <!-- Supabase Breakdown -->
      <h2 style="font-size: 16px; border-bottom: 2px solid #1a1a1a; padding-bottom: 8px;">Supabase (Database)</h2>
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
        <tr>
          <td style="padding: 8px; background: #f9f9f9;">Total Records</td>
          <td style="padding: 8px; background: #f9f9f9; text-align: right;"><strong>${b.supabase.total}</strong></td>
        </tr>
        <tr>
          <td style="padding: 8px; padding-left: 24px; color: #2e7d32;">↳ Active</td>
          <td style="padding: 8px; text-align: right; color: #2e7d32;"><strong>${b.supabase.active}</strong></td>
        </tr>
        <tr>
          <td style="padding: 8px; padding-left: 24px; color: #9e9e9e;">↳ Lapsed</td>
          <td style="padding: 8px; text-align: right; color: #9e9e9e;"><strong>${b.supabase.lapsed}</strong></td>
        </tr>
        <tr>
          <td style="padding: 8px; padding-left: 24px; color: #bdbdbd;">↳ Soft-deleted</td>
          <td style="padding: 8px; text-align: right; color: #bdbdbd;"><strong>${b.supabase.deleted}</strong></td>
        </tr>
        <tr style="border-top: 1px solid #eee;">
          <td style="padding: 8px; padding-left: 24px;">Profile complete</td>
          <td style="padding: 8px; text-align: right;"><strong>${b.supabase.profile_complete}</strong></td>
        </tr>
        <tr>
          <td style="padding: 8px; padding-left: 24px; color: #f57c00;">Profile incomplete</td>
          <td style="padding: 8px; text-align: right; color: #f57c00;"><strong>${b.supabase.profile_incomplete}</strong></td>
        </tr>
      </table>

      <!-- Webflow Breakdown -->
      <h2 style="font-size: 16px; border-bottom: 2px solid #1a1a1a; padding-bottom: 8px;">Webflow (Live Site)</h2>
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
        <tr>
          <td style="padding: 8px; background: #f9f9f9;">Total Items</td>
          <td style="padding: 8px; background: #f9f9f9; text-align: right;"><strong>${b.webflow.total}</strong></td>
        </tr>
        <tr>
          <td style="padding: 8px; padding-left: 24px; color: #2e7d32;">↳ Published (live)</td>
          <td style="padding: 8px; text-align: right; color: #2e7d32;"><strong>${b.webflow.published}</strong></td>
        </tr>
        <tr>
          <td style="padding: 8px; padding-left: 24px; color: #9e9e9e;">↳ Archived</td>
          <td style="padding: 8px; text-align: right; color: #9e9e9e;"><strong>${b.webflow.archived}</strong></td>
        </tr>
        <tr>
          <td style="padding: 8px; padding-left: 24px; color: #bdbdbd;">↳ Draft</td>
          <td style="padding: 8px; text-align: right; color: #bdbdbd;"><strong>${b.webflow.draft}</strong></td>
        </tr>
      </table>

      <!-- Data Flow Alignment -->
      <h2 style="font-size: 16px; border-bottom: 2px solid #1a1a1a; padding-bottom: 8px;">Data Flow Alignment</h2>
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
        <tr>
          <td style="padding: 8px; background: #e8f5e9;">Active + Profile Complete → Should be published</td>
          <td style="padding: 8px; background: #e8f5e9; text-align: right;"><strong>${b.expected.should_be_in_webflow}</strong></td>
        </tr>
        <tr>
          <td style="padding: 8px; padding-left: 24px;">↳ Correctly published</td>
          <td style="padding: 8px; text-align: right; color: ${b.expected.correctly_published === b.expected.should_be_in_webflow ? '#2e7d32' : '#f57c00'};"><strong>${b.expected.correctly_published}</strong></td>
        </tr>
        <tr>
          <td style="padding: 8px; background: #fafafa;">Lapsed/Deleted with Webflow ID → Should be archived</td>
          <td style="padding: 8px; background: #fafafa; text-align: right;"><strong>${b.expected.should_be_archived}</strong></td>
        </tr>
        <tr>
          <td style="padding: 8px; padding-left: 24px;">↳ Correctly archived</td>
          <td style="padding: 8px; text-align: right; color: ${b.expected.correctly_archived === b.expected.should_be_archived ? '#2e7d32' : '#f57c00'};"><strong>${b.expected.correctly_archived}</strong></td>
        </tr>
      </table>

      ${report.issues.length > 0 ? `
      <h2>Issues Found</h2>
      <table style="width: 100%; border-collapse: collapse;">
        <thead>
          <tr style="background: #f0f0f0;">
            <th style="padding: 8px; border: 1px solid #ddd; text-align: left;">Severity</th>
            <th style="padding: 8px; border: 1px solid #ddd; text-align: left;">Member</th>
            <th style="padding: 8px; border: 1px solid #ddd; text-align: left;">Details</th>
          </tr>
        </thead>
        <tbody>
          ${issueRows}
        </tbody>
      </table>
      ${report.issues.length > 20 ? `<p style="color: #666; font-size: 14px;">... and ${report.issues.length - 20} more issues</p>` : ''}
      ` : ''}

      ${paymentFailingIssues.length > 0 ? `
      <h2>Payments Failing (grace period)</h2>
      <p style="color: #666; font-size: 14px;">Stripe is retrying these members' cards. Per the Non-Payment Lifecycle SOP their profiles stay visible during the grace period; no action needed unless you want to contact them.</p>
      <table style="width: 100%; border-collapse: collapse;">
        <thead>
          <tr style="background: #f0f0f0;">
            <th style="padding: 8px; border: 1px solid #ddd; text-align: left;">Member</th>
            <th style="padding: 8px; border: 1px solid #ddd; text-align: left;">Details</th>
          </tr>
        </thead>
        <tbody>
          ${paymentFailingRows}
        </tbody>
      </table>
      ` : ''}

      <p style="margin-top: 20px; color: #666; font-size: 14px;">
        Report generated: ${new Date(report.timestamp).toLocaleString('en-AU', { timeZone: 'Australia/Sydney' })}
      </p>
    </div>
  </div>
</body>
</html>
`;

  try {
    await sendEmail({
      to: ADMIN_EMAIL,
      subject: `[MTNS MADE] Data Consistency Alert - ${report.summary.issues_critical} critical, ${report.summary.issues_warning} warnings`,
      html: emailHtml,
      from: FROM_SUPPORT,
    });
    console.log('Alert email sent to:', ADMIN_EMAIL);
  } catch (error) {
    console.error('Error sending alert email:', error);
  }
}

// Main handler
serve(async (req: Request) => {
  try {
    requireInternal(req);
  } catch (err) {
    const denied = authErrorResponse(err, {});
    if (denied) return denied;
    throw err;
  }
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response('Method not allowed', {
      status: 405,
      headers: corsHeaders,
    });
  }

  // Check environment variables
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return new Response(
      JSON.stringify({ success: false, error: 'Missing Supabase configuration' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  try {
    // Run consistency check
    const report = await runConsistencyCheck();

    // Save report to database (if table exists)
    try {
      await saveReport(report);
    } catch {
      console.log('consistency_reports table may not exist, skipping save');
    }

    // Send alert email if needed
    await sendAlertEmail(report);

    return new Response(
      JSON.stringify({
        success: true,
        report,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error('Consistency check error:', errorMessage);

    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
