/**
 * MTNS MADE - Jobs & Opportunities page (/opportunities/jobs)
 *
 * The list, filter buttons and pop-ups are built in Webflow and filled from the
 * "Jobs & Opportunities" collection. This script only does what depends on
 * today's date or on a click:
 *   - hides filter buttons for types with no listings, and filters the list
 *   - opens and closes the pop-up inside each list item
 *   - shows "Closing soon" in the last 14 days
 *   - adds the contact email, which is kept out of the page's HTML
 */
(function () {
  'use strict';

  const SUPABASE_URL = 'https://epszwomtxkpjegbjbixr.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_567NLTP3qU8_ONMFs44eow_WoNrIlCH';
  const DAY = 24 * 60 * 60 * 1000;
  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

  /** '31 Dec 2026' or '5 Sept 2026' -> time in ms, or null. */
  function closingTime(text) {
    const m = /^(\d{1,2}) ([a-z]{3})[a-z]* (\d{4})$/i.exec((text || '').trim());
    const month = m ? MONTHS.indexOf(m[2].toLowerCase()) : -1;
    return month < 0 ? null : Date.UTC(Number(m[3]), month, Number(m[1]));
  }

  function setUpFilters(root, items) {
    const bar = root.querySelector('.jobs_filters');
    if (!bar) return;
    const buttons = Array.from(bar.querySelectorAll('[data-jobs-filter]'));
    const all = buttons.find(b => b.dataset.jobsFilter === 'All');
    const types = [...new Set(items.map(i => i.dataset.jobType).filter(Boolean))];

    if (types.length < 2) { bar.style.display = 'none'; return; }

    // Buttons follow the order the types appear in the list, then All.
    buttons.forEach(b => { b.hidden = b !== all && !types.includes(b.dataset.jobsFilter); });
    types.forEach(type => {
      const button = buttons.find(b => b.dataset.jobsFilter === type);
      if (button) bar.insertBefore(button, all || null);
    });

    buttons.forEach(button => button.addEventListener('click', () => {
      buttons.forEach(b => {
        b.classList.toggle('is-active', b === button);
        b.setAttribute('aria-pressed', String(b === button));
      });
      items.forEach(i => { i.hidden = button !== all && i.dataset.jobType !== button.dataset.jobsFilter; });
    }));
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b === all)));
    bar.setAttribute('data-ready', '');
  }

  function setUpPopup(item) {
    const row = item.querySelector('.jobs_row');
    const overlay = item.querySelector('.jobs_overlay');
    if (!row || !overlay) return;
    const title = overlay.querySelector('.jobs_modal-title');
    if (title) overlay.setAttribute('aria-label', title.textContent);
    row.setAttribute('aria-haspopup', 'dialog');

    const apply = overlay.querySelector('.jobs_apply');
    if (apply) { apply.target = '_blank'; apply.rel = 'noopener'; }

    function onKey(e) { if (e.key === 'Escape') close(); }
    function close() {
      overlay.classList.remove('is-open');
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
      row.focus({ preventScroll: true });
    }
    row.addEventListener('click', () => {
      overlay.classList.add('is-open');
      overlay.scrollTop = 0;
      document.body.style.overflow = 'hidden';
      document.addEventListener('keydown', onKey);
      const button = overlay.querySelector('.jobs_close');
      if (button) button.focus({ preventScroll: true });
    });
    overlay.addEventListener('click', e => {
      if (e.target === overlay || e.target.closest('.jobs_close')) close();
    });
  }

  /** Moves the space before the date into the date's own text, so both are drawn as one piece. */
  function joinDate(date) {
    const space = date && date.previousSibling;
    if (!space || space.nodeType !== Node.TEXT_NODE || space.data.trim()) return;
    space.remove();
    date.textContent = ` ${date.textContent}`;
  }

  function markClosingSoon(item) {
    const date = item.querySelector('.jobs_date');
    joinDate(date);
    const time = closingTime(date && date.textContent);
    if (time === null) return;
    const days = (time - Date.now()) / DAY;
    if (days < 0 || days > 14) return;
    item.querySelectorAll('.jobs_soon, .jobs_meta-soon').forEach(el => el.classList.add('is-shown'));
    const label = item.querySelector('.jobs_meta-soon');
    if (label && label.previousElementSibling) label.previousElementSibling.textContent += ' ';
  }

  async function addContactEmails(items) {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/opportunities?select=id,member_contact_email&is_draft=eq.false&is_archived=eq.false`,
      { headers: { apikey: SUPABASE_KEY } }
    );
    if (!res.ok) throw new Error(`contact emails: ${res.status}`);
    const emails = new Map((await res.json()).map(o => [o.id, o.member_contact_email]));
    items.forEach(item => {
      const email = emails.get(item.dataset.jobId);
      const line = item.querySelector('.jobs_contact');
      const link = item.querySelector('.jobs_contact-link');
      if (!email || !line || !link) return;
      link.textContent = email;
      link.href = `mailto:${email}`;
      line.classList.add('is-shown');
    });
  }

  function init() {
    const root = document.querySelector('.jobs_component');
    if (!root) return;
    const items = Array.from(root.querySelectorAll('.jobs_item'));
    setUpFilters(root, items);
    items.forEach(setUpPopup);
    items.forEach(markClosingSoon);
    if (items.length) addContactEmails(items).catch(err => console.error('Jobs list:', err));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
