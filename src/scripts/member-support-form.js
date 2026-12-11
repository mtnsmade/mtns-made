/**
 * MTNS MADE - Member Support Ticket Form
 * Lets a logged-in member submit a support ticket and see their own tickets.
 *
 * Usage: Add to /profile/support
 * Container: #support-form-root
 */

(function() {
  'use strict';

  const SUPABASE_URL = 'https://epszwomtxkpjegbjbixr.supabase.co';
  const SUPABASE_ANON_KEY = 'sb_publishable_567NLTP3qU8_ONMFs44eow_WoNrIlCH';

  let currentMember = null;

  const styles = `
    .support-form-section {
      font-family: inherit;
    }
    .support-layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 0;
      align-items: start;
    }
    /* Two columns (form + tickets left, FAQs right) only once FAQs have
       loaded and there is room; otherwise a single stacked column with the
       form on top, then tickets, then FAQs. */
    @media (min-width: 1100px) {
      .support-layout.has-faq {
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
        gap: 40px;
      }
      .support-layout.has-faq .support-faq {
        margin-top: 0;
      }
    }
    .support-form input[type="text"],
    .support-form textarea {
      width: 100%;
      padding: 12px;
      border: 1px solid #ddd;
      border-radius: 8px;
      font-family: inherit;
      font-size: 14px;
      box-sizing: border-box;
      margin-bottom: 16px;
    }
    .support-form textarea {
      min-height: 140px;
      resize: vertical;
    }
    .support-form label {
      display: block;
      font-weight: 600;
      color: #333;
      margin-bottom: 6px;
      font-size: 14px;
    }
    .support-form-btn {
      padding: 12px 24px;
      border: none;
      border-radius: 4px;
      background: #333;
      color: #fff;
      font-size: 14px;
      font-weight: 500;
      cursor: pointer;
    }
    .support-form-btn:hover {
      background: #555;
    }
    .support-form-btn:disabled {
      background: #999;
      cursor: not-allowed;
    }
    .support-form-message {
      padding: 12px 16px;
      border-radius: 8px;
      margin-bottom: 16px;
      font-size: 14px;
    }
    .support-form-message.success {
      background: #e8f5e9;
      color: #2e7d32;
    }
    .support-form-message.error {
      background: #fdecea;
      color: #c0392b;
    }
    .support-tickets-list {
      margin-top: 32px;
    }
    .support-tickets-title {
      font-size: 16px;
      font-weight: 600;
      color: #333;
      margin-bottom: 12px;
    }
    .support-ticket-item {
      background: #fff;
      border: 1px solid #e0e0e0;
      border-radius: 8px;
      padding: 16px;
      margin-bottom: 12px;
    }
    .support-ticket-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
    }
    .support-ticket-title {
      font-weight: 600;
      color: #333;
      margin: 0;
    }
    .support-ticket-status {
      font-size: 12px;
      font-weight: 600;
      color: #666;
      white-space: nowrap;
    }
    .support-ticket-date {
      font-size: 12px;
      color: #999;
      margin-top: 4px;
    }
    .support-tickets-empty {
      color: #666;
      font-size: 14px;
    }
    .support-ticket-toggle {
      display: block;
      width: 100%;
      background: none;
      border: none;
      padding: 0;
      margin: 0;
      text-align: left;
      font: inherit;
      color: inherit;
      cursor: pointer;
    }
    .support-ticket-toggle:focus-visible {
      outline: 2px solid #333;
      outline-offset: 4px;
      border-radius: 4px;
    }
    .support-ticket-more {
      font-size: 12px;
      color: #666;
      margin-top: 6px;
      text-decoration: underline;
    }
    .support-ticket-detail {
      margin-top: 14px;
      padding-top: 14px;
      border-top: 1px solid #eee;
      font-size: 14px;
      line-height: 1.6;
      color: #444;
    }
    .support-ticket-detail[hidden] {
      display: none;
    }
    .support-ticket-label {
      font-size: 11px;
      font-weight: 600;
      color: #888;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin: 0 0 6px 0;
    }
    .support-ticket-description {
      white-space: pre-wrap;
      margin: 0 0 16px 0;
    }
    .support-ticket-reply {
      background: #f7f7f7;
      border-left: 3px solid #333;
      border-radius: 4px;
      padding: 10px 14px;
      margin-bottom: 10px;
    }
    .support-ticket-reply-meta {
      font-size: 12px;
      color: #888;
      margin-bottom: 4px;
    }
    .support-ticket-reply-body {
      white-space: pre-wrap;
    }
    .support-ticket-reply img {
      max-width: 100%;
      border-radius: 4px;
      margin-top: 8px;
      display: block;
    }

    .support-faq {
      margin-top: 32px;
    }
    .support-faq-title {
      font-size: 16px;
      font-weight: 600;
      color: #333;
      margin-bottom: 12px;
    }
    .support-faq details {
      background: #fff;
      border: 1px solid #e0e0e0;
      border-radius: 8px;
      margin-bottom: 8px;
    }
    .support-faq summary {
      cursor: pointer;
      list-style: none;
      padding: 14px 44px 14px 16px;
      font-weight: 600;
      font-size: 15px;
      color: #333;
      position: relative;
    }
    .support-faq summary::-webkit-details-marker {
      display: none;
    }
    .support-faq summary::after {
      content: '+';
      position: absolute;
      right: 16px;
      top: 50%;
      transform: translateY(-50%);
      font-size: 20px;
      font-weight: 400;
      line-height: 1;
    }
    .support-faq details[open] summary::after {
      content: '\\2212';
    }
    .support-faq-answer {
      padding: 0 16px 16px 16px;
      font-size: 14px;
      line-height: 1.6;
      color: #444;
    }
    .support-faq-answer h2 {
      font-size: 16px;
      margin: 0 0 8px 0;
    }
    .support-faq-answer h3 {
      font-size: 14px;
      margin: 16px 0 4px 0;
    }
    .support-faq-answer p {
      margin: 0 0 8px 0;
    }
    .support-faq-answer ul {
      margin: 0 0 8px 0;
      padding-left: 20px;
    }
  `;

  const STATUS_LABELS = {
    not_started: 'Not Started',
    in_progress: 'In Progress',
    feedback_needed: 'Feedback Needed',
    complete: 'Complete',
    stalled: 'Stalled',
  };

  function injectStyles() {
    if (!document.getElementById('support-form-styles')) {
      const styleEl = document.createElement('style');
      styleEl.id = 'support-form-styles';
      styleEl.textContent = styles;
      document.head.appendChild(styleEl);
    }
  }

  function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  async function callTicketFunction(payload) {
    const token = (typeof window.$memberstackDom?.getMemberCookie === 'function' ? await window.$memberstackDom.getMemberCookie() : '') || '';
    const response = await fetch(`${SUPABASE_URL}/functions/v1/submit-support-ticket`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'apikey': SUPABASE_ANON_KEY,
        'X-Member-Token': token,
      },
      body: JSON.stringify(payload),
    });
    if (response.status === 401) window.dispatchEvent(new CustomEvent('mtns:login-expired'));
    return response.json();
  }

  async function init() {
    const container = document.getElementById('support-form-root');
    if (!container) {
      console.log('Support form container not found');
      return;
    }

    injectStyles();

    const memberstack = window.$memberstackDom;
    if (!memberstack) {
      container.innerHTML = '<p>Please log in to submit a support ticket.</p>';
      return;
    }

    const { data: member } = await memberstack.getCurrentMember();
    if (!member) {
      container.innerHTML = '<p>Please log in to submit a support ticket.</p>';
      return;
    }

    currentMember = member;
    render(container);
    await loadTickets(container);
    loadFaqs();
  }

  function render(container) {
    container.innerHTML = `
      <div class="support-form-section">
       <div class="support-layout" id="support-layout">
        <div class="support-col-main">
        <div id="support-form-message"></div>
        <form class="support-form" id="support-form">
          <label for="support-title">Subject</label>
          <input type="text" id="support-title" required maxlength="200">
          <label for="support-description">Message</label>
          <textarea id="support-description" required></textarea>
          <button type="submit" class="support-form-btn" id="support-submit-btn">Submit Ticket</button>
        </form>
        <div class="support-tickets-list">
          <div class="support-tickets-title">My Support Tickets</div>
          <div id="support-tickets-container">Loading...</div>
        </div>
        </div>
        <div class="support-col-faq" id="support-faq-container"></div>
       </div>
      </div>
    `;

    document.getElementById('support-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      await submitTicket(container);
    });
  }

  async function submitTicket(container) {
    const titleInput = document.getElementById('support-title');
    const descriptionInput = document.getElementById('support-description');
    const submitBtn = document.getElementById('support-submit-btn');
    const messageEl = document.getElementById('support-form-message');

    const title = titleInput.value.trim();
    const description = descriptionInput.value.trim();
    if (!title || !description) return;

    submitBtn.disabled = true;
    submitBtn.textContent = 'Submitting...';
    messageEl.innerHTML = '';

    try {
      const response = await fetch(`${SUPABASE_URL}/functions/v1/submit-support-ticket`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
          'apikey': SUPABASE_ANON_KEY,
          'X-Member-Token': (typeof window.$memberstackDom?.getMemberCookie === 'function' ? await window.$memberstackDom.getMemberCookie() : '') || '',
        },
        body: JSON.stringify({
          mode: 'create',
          memberstackId: currentMember.id,
          memberName: [currentMember.customFields?.['first-name'], currentMember.customFields?.['last-name']].filter(Boolean).join(' ') || currentMember.auth?.email || '',
          memberEmail: currentMember.auth?.email || '',
          title,
          description,
        }),
      });

      if (response.status === 401) window.dispatchEvent(new CustomEvent('mtns:login-expired'));
      const result = await response.json();
      if (!result.success) throw new Error(result.error || 'Failed to submit ticket');

      messageEl.innerHTML = '<div class="support-form-message success">Your ticket has been submitted. We\'ll be in touch soon.</div>';
      titleInput.value = '';
      descriptionInput.value = '';
      await loadTickets(container);
    } catch (error) {
      console.error('Error submitting support ticket:', error);
      messageEl.innerHTML = '<div class="support-form-message error">Something went wrong submitting your ticket. Please try again.</div>';
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Submit Ticket';
    }
  }

  async function loadTickets(container) {
    const ticketsContainer = document.getElementById('support-tickets-container');
    if (!ticketsContainer) return;

    try {
      const result = await callTicketFunction({
        mode: 'list',
        memberstackId: currentMember.id,
      });
      if (!result.success) throw new Error(result.error || 'Failed to load tickets');

      renderTickets(ticketsContainer, result.tickets || []);
    } catch (error) {
      console.error('Error loading support tickets:', error);
      ticketsContainer.innerHTML = '<p class="support-tickets-empty">Error loading your tickets.</p>';
    }
  }

  // Member FAQs (same source as the dashboard accordion: published "Member FAQ"
  // items from the Webflow FAQ collection via the get-member-faqs edge function).
  // Shown under the form and tickets. A failure here must never affect the form.
  async function loadFaqs() {
    const faqContainer = document.getElementById('support-faq-container');
    if (!faqContainer) return;

    try {
      const response = await fetch(`${SUPABASE_URL}/functions/v1/get-member-faqs`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
          'apikey': SUPABASE_ANON_KEY,
        },
        body: '{}',
      });
      const result = await response.json();
      if (!result.success || !result.faqs || result.faqs.length === 0) return;

      const layout = document.getElementById('support-layout');
      if (layout) layout.classList.add('has-faq');
      faqContainer.innerHTML = `
        <div class="support-faq">
          <div class="support-faq-title">Member FAQs</div>
          ${result.faqs.map(faq => `
            <details>
              <summary>${escapeHtml(faq.question)}</summary>
              <div class="support-faq-answer">${faq.answer}</div>
            </details>
          `).join('')}
        </div>
      `;
    } catch (error) {
      console.error('Error loading member FAQs:', error);
    }
  }

  function formatDate(value) {
    return new Date(value).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function renderTickets(container, tickets) {
    if (tickets.length === 0) {
      container.innerHTML = '<p class="support-tickets-empty">You haven\'t submitted any support tickets yet.</p>';
      return;
    }

    container.innerHTML = tickets.map(ticket => {
      const statusLabel = STATUS_LABELS[ticket.status] || ticket.status;
      const detailId = `support-ticket-detail-${escapeHtml(ticket.id)}`;
      return `
        <div class="support-ticket-item">
          <button type="button" class="support-ticket-toggle" data-ticket-id="${escapeHtml(ticket.id)}" aria-expanded="false" aria-controls="${detailId}">
            <div class="support-ticket-header">
              <p class="support-ticket-title">${escapeHtml(ticket.title)}</p>
              <span class="support-ticket-status">${escapeHtml(statusLabel)}</span>
            </div>
            <div class="support-ticket-date">Submitted ${formatDate(ticket.created_at)}</div>
            <div class="support-ticket-more">View ticket and replies</div>
          </button>
          <div class="support-ticket-detail" id="${detailId}" hidden></div>
        </div>
      `;
    }).join('');

    container.querySelectorAll('.support-ticket-toggle').forEach(button => {
      button.addEventListener('click', () => toggleTicket(button));
    });
  }

  async function toggleTicket(button) {
    const detail = document.getElementById(button.getAttribute('aria-controls'));
    const more = button.querySelector('.support-ticket-more');
    if (!detail) return;

    const opening = detail.hidden;
    detail.hidden = !opening;
    button.setAttribute('aria-expanded', opening ? 'true' : 'false');
    if (more) more.textContent = opening ? 'Hide ticket' : 'View ticket and replies';
    if (!opening) return;

    // Load every time it opens, so new replies show without a page reload.
    detail.innerHTML = '<p class="support-tickets-empty">Loading...</p>';
    try {
      const result = await callTicketFunction({ mode: 'get', ticketId: button.dataset.ticketId });
      if (!result.success || !result.ticket) throw new Error(result.error || 'Failed to load ticket');
      renderTicketDetail(detail, result.ticket);
    } catch (error) {
      console.error('Error loading support ticket:', error);
      detail.innerHTML = '<p class="support-tickets-empty">Error loading this ticket. Please try again.</p>';
    }
  }

  function renderTicketDetail(detail, ticket) {
    const replies = ticket.replies || [];
    detail.innerHTML = `
      <p class="support-ticket-label">Your message</p>
      <p class="support-ticket-description">${escapeHtml(ticket.description || '')}</p>
      <p class="support-ticket-label">Replies from MTNS MADE</p>
      ${replies.length === 0
        ? '<p class="support-tickets-empty">No replies yet. We\'ll email you when we reply.</p>'
        : replies.map(reply => `
          <div class="support-ticket-reply">
            <div class="support-ticket-reply-meta">${formatDate(reply.created_at)}</div>
            <div class="support-ticket-reply-body">${escapeHtml(reply.body)}</div>
            ${reply.image_url ? `<img src="${escapeHtml(reply.image_url)}" alt="Screenshot attached to this reply" loading="lazy">` : ''}
          </div>
        `).join('')}
    `;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
