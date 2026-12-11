/**
 * Footer newsletter form -> Supabase newsletter-subscribe -> Mailchimp.
 * Takes over the Webflow "Footer Subscribe Form" submit and shows Webflow's own
 * success / error blocks (.w-form-done / .w-form-fail) when it finishes.
 * Any form with data-newsletter-form also works.
 */
(function () {
  const ENDPOINT = 'https://epszwomtxkpjegbjbixr.supabase.co/functions/v1/newsletter-subscribe';
  const SELECTOR = '#wf-form-Footer-Subscribe-Form, form[data-newsletter-form]';

  function setup(form) {
    if (form.dataset.newsletterReady) return;
    form.dataset.newsletterReady = 'true';

    // Hidden honeypot field; people never see or fill it.
    const trap = document.createElement('input');
    trap.type = 'text';
    trap.name = 'website';
    trap.tabIndex = -1;
    trap.autocomplete = 'off';
    trap.setAttribute('aria-hidden', 'true');
    trap.style.cssText = 'position:absolute;left:-9999px;width:1px;height:1px;opacity:0;';
    form.appendChild(trap);

    const block = form.closest('.w-form') || form.parentElement;
    const done = block && block.querySelector('.w-form-done');
    const fail = block && block.querySelector('.w-form-fail');
    const button = form.querySelector('[type="submit"]');

    // Capture phase, so Webflow's own handler does not also submit the form.
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      event.stopImmediatePropagation();

      const emailInput = form.querySelector('input[type="email"]');
      const email = emailInput ? emailInput.value.trim() : '';
      if (!email) return;

      const label = button ? button.value || button.textContent : '';
      if (button) {
        button.disabled = true;
        if (button.dataset.wait) button.value = button.dataset.wait;
      }
      if (fail) fail.style.display = 'none';

      let ok = false;
      let message = '';
      try {
        const res = await fetch(ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, website: trap.value }),
        });
        const body = await res.json().catch(() => ({}));
        ok = res.ok && body.ok === true;
        message = body.error || '';
      } catch (err) {
        console.error('Newsletter sign-up failed:', err);
      }

      if (button) {
        button.disabled = false;
        if (button.value !== undefined) button.value = label;
      }
      if (ok) {
        form.style.display = 'none';
        if (done) done.style.display = 'block';
      } else if (fail) {
        const text = fail.querySelector('div') || fail;
        if (message) text.textContent = message;
        fail.style.display = 'block';
      } else {
        alert(message || 'Sorry, we could not sign you up just now.');
      }
    }, true);
  }

  function init() {
    document.querySelectorAll(SELECTOR).forEach(setup);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
