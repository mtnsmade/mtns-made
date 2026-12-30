/**
 * MTNS MADE - Member filter for the directory pages.
 *
 * The buttons and cards are normal Webflow elements. This script only shows,
 * hides and counts them. Pick several buttons; a card shows when it has ANY.
 *
 * It looks for these attributes, set in Webflow:
 *   data-filter-root      around everything
 *   data-filter="slug"    a button ("all" and "reset" clear every choice)
 *   data-tags="slug slug" a card, from the member's "Filter tags" field
 *   data-filter-trigger / -label / -options   the phone menu
 *   data-filter-count     the "42 members" line
 *
 * Webflow shows at most 100 cards at a time, so longer lists use its
 * pagination and this script adds the remaining pages to the first.
 */
(function () {
  'use strict';
  const SWAP_MS = 300;

  // Add the cards from the list's later pages. If one can't be loaded, the
  // Previous / Next links stay so nobody is unreachable.
  async function loadRemainingPages(root) {
    const list = root.querySelector('[data-tags]')?.parentElement;
    const pager = root.querySelector('.w-pagination-wrapper');
    if (!list || !pager) return;
    const nextUrl = (el) => el?.querySelector('.w-pagination-next')?.getAttribute('href');
    let url = nextUrl(pager);
    try {
      while (url) {
        const res = await fetch(new URL(url, location.href));
        if (!res.ok) throw new Error('page returned ' + res.status);
        const page = new DOMParser().parseFromString(await res.text(), 'text/html').querySelector('[data-filter-root]');
        const cards = page ? page.querySelectorAll('[data-tags]') : [];
        if (!cards.length) break;
        cards.forEach((card) => list.append(document.importNode(card, true)));
        url = nextUrl(page);
      }
      pager.style.display = 'none';
    } catch (err) {
      console.error('Member filter: could not load every page of members', err);
    }
  }

  async function start(root) {
    const $ = (s) => root.querySelector(s);
    const buttons = [...root.querySelectorAll('[data-filter]')];
    const trigger = $('[data-filter-trigger]');
    const options = $('[data-filter-options]');
    const label = $('[data-filter-label]');
    const count = $('[data-filter-count]');
    const restLabel = label ? label.textContent : '';
    const chosen = new Set();
    let cards = [];
    let timer = null;

    const fits = (card) => !chosen.size || card.tags.some((t) => chosen.has(t));

    function openMenu(open) {
      if (!trigger || !options) return;
      options.toggleAttribute('data-open', open);
      trigger.setAttribute('aria-expanded', String(open));
    }

    function readCards() {
      cards = [...root.querySelectorAll('[data-tags]')].map((el) => ({ el, tags: el.dataset.tags.split(' ').filter(Boolean) }));
    }

    function settle() {
      cards.forEach((card) => {
        const show = fits(card);
        card.el.dataset.state = show ? 'show' : 'hide';
        card.el.inert = !show;
      });
    }

    function paint() {
      root.toggleAttribute('data-chosen', chosen.size > 0);
      let onlyChoice = '';
      buttons.forEach((b) => {
        const f = b.dataset.filter;
        if (f === 'reset') return;
        const on = f === 'all' ? !chosen.size : chosen.has(f);
        b.setAttribute('aria-pressed', String(on));
        if (on) onlyChoice = b.textContent.trim();
      });
      if (label) label.textContent = !chosen.size ? restLabel : chosen.size === 1 ? onlyChoice : chosen.size + ' filters selected';
      if (count) {
        const shown = cards.filter(fits).length;
        count.textContent = shown + ' members' + (chosen.size ? ' (filtered from ' + cards.length + ')' : '');
      }
    }

    root.addEventListener('click', (e) => {
      if (trigger && trigger.contains(e.target)) return openMenu(!options.hasAttribute('data-open'));
      const button = e.target.closest('[data-filter]');
      if (!button) return;
      const f = button.dataset.filter;
      if (f === 'all' || f === 'reset') {
        openMenu(false);
        if (!chosen.size) return;
        chosen.clear();
      } else if (!chosen.delete(f)) {
        chosen.add(f);
      }
      paint();
      cards.forEach((card) => { if (card.el.dataset.state === 'show') card.el.dataset.state = 'leaving'; });
      clearTimeout(timer);
      timer = setTimeout(settle, SWAP_MS);
    });
    document.addEventListener('click', (e) => {
      if (!trigger?.contains(e.target) && !options?.contains(e.target)) openMenu(false);
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') openMenu(false); });

    await loadRemainingPages(root);
    readCards();
    paint();
    settle();
  }

  const init = () => document.querySelectorAll('[data-filter-root]').forEach(start);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
