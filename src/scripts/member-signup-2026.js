// Member Signup 2026 Script
// Simplified signup form - collects basic info only
// Membership type passed via URL parameter
// Full profile completion happens post-payment in onboarding

(function() {
  console.log('Member signup 2026 script loaded');

  // ============================================
  // CONFIGURATION
  // ============================================

  // Membership types with their Memberstack plan and price IDs
  const MEMBERSHIP_TYPES = {
    'emerging': {
      name: 'Emerging',
      planId: 'pln_emerging-i59k0l22',
      monthlyPriceId: 'prc_2026-emerging-monthly-fd2ia06uj',
      yearlyPriceId: 'prc_2026-emerging-annual-lk2i906t0'
    },
    'professional': {
      name: 'Professional',
      planId: 'pln_professional-ic970osr',
      monthlyPriceId: 'prc_2026-professional-monthly-e72ib06fg',
      yearlyPriceId: 'prc_2026-professional-annual-8x2ix01w6'
    },
    'not-for-profit': {
      name: 'Not For Profit',
      planId: 'pln_not-for-profit-qaa106a4',
      monthlyPriceId: 'prc_2026-not-for-profit-monthly-442j001xz',
      yearlyPriceId: 'prc_2026-not-for-profit-annual-0j2go0ypj'
    },
    'small-business': {
      name: 'Small Business',
      planId: 'pln_small-business-qsa506lc',
      monthlyPriceId: 'prc_2026-small-business-monthly-wv2gm0yo4',
      yearlyPriceId: 'prc_2026-small-business-annual-el2ic068k'
    },
    'large-business': {
      name: 'Large Business',
      planId: 'pln_medium-large-business-9qa706pj',
      monthlyPriceId: 'prc_2026-medium-large-business-monthly-3m2gn0yxa',
      yearlyPriceId: 'prc_2026-medium-large-business-annual-su2iy0155'
    },
    'spaces-suppliers': {
      name: 'Spaces / Suppliers',
      planId: 'pln_creative-spaces-suppliers-ck5s08g3',
      monthlyPriceId: 'prc_spaces-suppliers-monthly-odbt0bpb',
      yearlyPriceId: 'prc_spaces-suppliers-yearly-o0bo07rj'
    }
  };

  // Suburbs data (from Webflow CMS). This must match the approved Blue
  // Mountains LGA list Hannah confirmed 2026-09-17 (R-015 / ticket
  // 11802ecb) - Bilpin and Penrith excluded (not actually in the LGA;
  // still in the Supabase suburbs table itself since existing members
  // already have profiles set to one of these), Hawkesbury Heights and
  // Mount Riverview added (were missing entirely - created as new Webflow
  // CMS items 2026-09-17, webflow_id below is real, not a placeholder).
  const SUBURBS = [
    { id: '64bfb65db1569eeda7582433', name: 'Bell', slug: 'bell' },
    { id: '64bfb65d757e05b74ba0e403', name: 'Blackheath', slug: 'blackheath' },
    { id: '64bfb65d6a8497d80eb5b5c6', name: 'Blaxland', slug: 'blaxland' },
    { id: '64bfb65d409f7c767042076c', name: 'Bullaburra', slug: 'bullaburra' },
    { id: '64bfb65d409f7c767042076d', name: 'Faulconbridge', slug: 'faulconbridge' },
    { id: '64bfb65d655ee21e8c72ee13', name: 'Glenbrook', slug: 'glenbrook' },
    { id: '6aaba004cf957261a1fbdd66', name: 'Hawkesbury Heights', slug: 'hawkesbury-heights' },
    { id: '64bfb65d2cc46c71a5be8efb', name: 'Hazelbrook', slug: 'hazelbrook' },
    { id: '64bfb65d7519806dd636ca2a', name: 'Katoomba', slug: 'katoomba' },
    { id: '64bfb65e2cc46c71a5be8f19', name: 'Lapstone', slug: 'lapstone' },
    { id: '64bfb65e57a4cc3165c39201', name: 'Lawson', slug: 'lawson' },
    { id: '64bfb65ec791453caa2f9d46', name: 'Leura', slug: 'leura' },
    { id: '64bfb65ec791453caa2f9d4f', name: 'Linden', slug: 'linden' },
    { id: '64bfb65e75299ea8759da3c3', name: 'Medlow Bath', slug: 'medlow-bath' },
    { id: '64bfb65ec016ed44dbb8add3', name: 'Megalong Valley', slug: 'megalong-valley' },
    { id: '64bfb65ec7c3a0d4663a1577', name: 'Mount Irvine', slug: 'mount-irvine' },
    { id: '6aaba005c9468760f802a52e', name: 'Mount Riverview', slug: 'mount-riverview' },
    { id: '64bfb65fafe29b2df8a63f02', name: 'Mount Tomah', slug: 'mount-tomah' },
    { id: '64bfb65f7519806dd636cccf', name: 'Mount Victoria', slug: 'mount-victoria' },
    { id: '64bfb65f2cc46c71a5be9045', name: 'Mount Wilson', slug: 'mount-wilson' },
    { id: '64bfb65f2cc46c71a5be907d', name: 'Springwood', slug: 'springwood' },
    { id: '64bfb65feec6228116d7a9f3', name: 'Sun Valley', slug: 'sun-valley' },
    { id: '64bfb65f73964b051a9b6baf', name: 'Valley Heights', slug: 'valley-heights' },
    { id: '64bfb65fd304d7de5fc6ecf0', name: 'Warrimoo', slug: 'warrimoo' },
    { id: '64bfb65f9f89e1af537ca7e1', name: 'Wentworth Falls', slug: 'wentworth-falls' },
    { id: '64bfb65fc3353671103219b0', name: 'Winmalee', slug: 'winmalee' },
    { id: '64bfb65f363259218e7640bf', name: 'Woodford', slug: 'woodford' },
    { id: '64bfb66060c8908f983dd9e6', name: 'Yellow Rock', slug: 'yellow-rock' }
  ];

  // Styles - consistent with member-events.js
  const styles = `
    .ms-container {
      font-family: inherit;
      width: 100%;
      max-width: 600px;
      margin: 0 auto;
    }
    .ms-header {
      text-align: center;
      margin-bottom: 32px;
    }
    .ms-header h2 {
      margin: 0 0 8px 0;
      font-size: 28px;
      color: #333;
    }
    .ms-header p {
      margin: 0;
      color: #666;
      font-size: 16px;
    }
    .ms-membership-badge {
      display: inline-block;
      background: #333;
      color: #fff;
      padding: 6px 16px;
      border-radius: 20px;
      font-size: 14px;
      font-weight: 600;
      margin-top: 12px;
    }
    .ms-form {
      background: #fff;
      border-radius: 8px;
      padding: 32px;
      border: 1px solid #e0e0e0;
    }
    .ms-form-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px;
    }
    @media (max-width: 600px) {
      .ms-form-row {
        grid-template-columns: 1fr;
      }
      .ms-form {
        padding: 24px 16px;
      }
    }
    .ms-form-field {
      margin-bottom: 20px;
    }
    .ms-form-field.full-width {
      grid-column: 1 / -1;
    }
    .ms-form-field label {
      display: block;
      font-size: 14px;
      font-weight: 600;
      color: #333;
      margin-bottom: 8px;
      text-align: left;
    }
    .ms-form-field label span {
      color: #dc3545;
    }
    .ms-form-field .ms-hint {
      font-size: 12px;
      color: #666;
      margin-top: 4px;
    }
    .ms-form-input {
      width: 100%;
      padding: 12px 14px;
      border: 1px solid #ddd;
      border-radius: 4px;
      font-size: 14px;
      font-family: inherit;
      box-sizing: border-box;
      transition: border-color 0.2s;
    }
    .ms-form-input:focus {
      outline: none;
      border-color: #333;
    }
    .ms-form-input.error {
      border-color: #dc3545;
    }
    select.ms-form-input {
      appearance: none;
      background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%23333' d='M6 8L1 3h10z'/%3E%3C/svg%3E");
      background-repeat: no-repeat;
      background-position: right 12px center;
      padding-right: 36px;
    }
    .ms-error-msg {
      font-size: 12px;
      color: #dc3545;
      margin-top: 4px;
      display: none;
    }
    .ms-error-msg.visible {
      display: block;
    }
    .ms-checkbox-field {
      margin-bottom: 16px;
    }
    .ms-checkbox-field label {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      font-weight: 400;
      cursor: pointer;
    }
    .ms-checkbox-field input[type="checkbox"] {
      margin-top: 3px;
      width: 18px;
      height: 18px;
      flex-shrink: 0;
    }
    .ms-checkbox-field a {
      color: #007bff;
      text-decoration: underline;
    }
    .ms-btn {
      background: #333;
      color: #fff;
      border: none;
      padding: 14px 28px;
      border-radius: 4px;
      cursor: pointer;
      font-size: 16px;
      font-weight: 600;
      transition: background 0.2s;
      width: 100%;
      margin-top: 12px;
    }
    .ms-btn:hover {
      background: #555;
    }
    .ms-btn:disabled {
      background: #999;
      cursor: not-allowed;
    }
    .ms-divider {
      display: flex;
      align-items: center;
      margin: 24px 0;
      color: #999;
      font-size: 13px;
    }
    .ms-divider::before,
    .ms-divider::after {
      content: '';
      flex: 1;
      height: 1px;
      background: #ddd;
    }
    .ms-divider::before {
      margin-right: 16px;
    }
    .ms-divider::after {
      margin-left: 16px;
    }
    .ms-login-link {
      text-align: center;
      margin-top: 20px;
      font-size: 14px;
      color: #666;
    }
    .ms-login-link a {
      color: #333;
      font-weight: 600;
      text-decoration: none;
    }
    .ms-login-link a:hover {
      text-decoration: underline;
    }
    .ms-loading {
      text-align: center;
      padding: 60px 20px;
      color: #666;
    }
    .ms-error-banner {
      background: #f8d7da;
      border: 1px solid #f5c6cb;
      color: #721c24;
      padding: 12px 16px;
      border-radius: 4px;
      margin-bottom: 20px;
      font-size: 14px;
    }
    .ms-info-box {
      padding: 16px;
      background: #e8f4fc;
      border-radius: 8px;
      margin-bottom: 24px;
      border-left: 4px solid #007bff;
    }
    .ms-info-box p {
      margin: 0;
      font-size: 14px;
      color: #333;
      line-height: 1.5;
    }
    .ms-password-requirements {
      font-size: 12px;
      color: #666;
      margin-top: 8px;
      padding-left: 16px;
    }
    .ms-password-requirements li {
      margin-bottom: 4px;
    }
  `;

  // Get membership type and billing frequency from URL parameters
  function getSignupParamsFromUrl() {
    const params = new URLSearchParams(window.location.search);
    let type = params.get('type');
    let billing = params.get('billing') || 'monthly'; // Default to monthly

    // Validate type
    if (!type || !MEMBERSHIP_TYPES[type]) {
      // Try to extract from URL path (e.g., /join/signup/2026/professional)
      const pathMatch = window.location.pathname.match(/\/join\/signup\/2026\/([^\/]+)/);
      if (pathMatch && MEMBERSHIP_TYPES[pathMatch[1]]) {
        type = pathMatch[1];
      } else {
        type = null;
      }
    }

    // Validate billing
    if (billing !== 'monthly' && billing !== 'yearly') {
      billing = 'monthly';
    }

    return { type, billing };
  }

  // Generate slug from name
  function generateSlug(firstName, lastName) {
    const fullName = `${firstName} ${lastName}`.toLowerCase();
    return fullName
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  }

  // Create suburb dropdown HTML
  function createSuburbSelect() {
    let options = '<option value="">Select your suburb...</option>';
    SUBURBS.forEach(suburb => {
      options += `<option value="${suburb.id}" data-slug="${suburb.slug}">${suburb.name}</option>`;
    });
    return `<select class="ms-form-input" id="ms-suburb" required>${options}</select>`;
  }

  // Wait for Memberstack
  function waitForMemberstack() {
    return new Promise((resolve, reject) => {
      let attempts = 0;
      const maxAttempts = 50;

      const check = setInterval(() => {
        attempts++;
        if (window.$memberstackDom) {
          clearInterval(check);
          resolve();
        } else if (attempts >= maxAttempts) {
          clearInterval(check);
          reject(new Error('Memberstack not loaded'));
        }
      }, 100);
    });
  }

  // Validate email format
  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  // Validate password strength
  function isValidPassword(password) {
    return password.length >= 8;
  }

  // Render the signup form
  function renderForm(container, membershipType, billingFrequency) {
    const typeInfo = MEMBERSHIP_TYPES[membershipType];
    const billingLabel = billingFrequency === 'yearly' ? 'Yearly' : 'Monthly';

    container.innerHTML = `
      <div class="ms-container">
        <div class="ms-header">
          <h2>CREATE YOUR ACCOUNT</h2>
          <div class="ms-membership-badge">${typeInfo.name} - ${billingLabel}</div>
        </div>

        <div class="ms-form">
          <div class="ms-error-banner" id="ms-error-banner" style="display: none;"></div>

          <div class="ms-form-row">
            <div class="ms-form-field">
              <label>First Name <span>*</span></label>
              <input type="text" class="ms-form-input" id="ms-first-name" required>
            </div>
            <div class="ms-form-field">
              <label>Last Name <span>*</span></label>
              <input type="text" class="ms-form-input" id="ms-last-name" required>
            </div>
          </div>

          <div class="ms-form-field">
            <label>Email <span>*</span></label>
            <input type="email" class="ms-form-input" id="ms-email" required>
            <div class="ms-error-msg" id="ms-email-error">Please enter a valid email address</div>
          </div>

          <div class="ms-form-field">
            <label>Suburb <span>*</span></label>
            ${createSuburbSelect()}
            <div class="ms-hint">Select the suburb where you live or where the majority of your business activity takes place</div>
          </div>

          <div class="ms-form-field">
            <label>Password <span>*</span></label>
            <input type="password" class="ms-form-input" id="ms-password" required>
            <ul class="ms-password-requirements">
              <li>At least 8 characters</li>
            </ul>
            <div class="ms-error-msg" id="ms-password-error">Password must be at least 8 characters</div>
          </div>

          <div class="ms-divider">Confirmations</div>

          <div class="ms-checkbox-field">
            <label>
              <input type="checkbox" id="ms-confirm-location" required>
              <span>I confirm that I live or work within the Blue Mountains</span>
            </label>
          </div>

          <div class="ms-checkbox-field">
            <label>
              <input type="checkbox" id="ms-confirm-creative" required>
              <span>I confirm that I work in the creative industries as per <a href="#" data-modal="creative-definition">this definition</a></span>
            </label>
          </div>

          <button type="button" class="ms-btn" id="ms-submit-btn">
            Create Account & Continue to Payment
          </button>

          <div class="ms-login-link">
            Already have an account? <a href="/login">Log in</a>
          </div>
        </div>
      </div>
    `;

    setupFormHandlers(container, membershipType, billingFrequency);
  }

  // Setup form event handlers
  function setupFormHandlers(container, membershipType, billingFrequency) {
    const form = container.querySelector('.ms-form');
    const submitBtn = container.querySelector('#ms-submit-btn');
    const emailInput = container.querySelector('#ms-email');
    const passwordInput = container.querySelector('#ms-password');
    const emailError = container.querySelector('#ms-email-error');
    const passwordError = container.querySelector('#ms-password-error');
    const errorBanner = container.querySelector('#ms-error-banner');

    // Email validation on blur
    emailInput.addEventListener('blur', () => {
      const isValid = isValidEmail(emailInput.value);
      emailInput.classList.toggle('error', !isValid && emailInput.value);
      emailError.classList.toggle('visible', !isValid && emailInput.value);
    });

    // Password validation on blur
    passwordInput.addEventListener('blur', () => {
      const isValid = isValidPassword(passwordInput.value);
      passwordInput.classList.toggle('error', !isValid && passwordInput.value);
      passwordError.classList.toggle('visible', !isValid && passwordInput.value);
    });

    // Submit handler
    submitBtn.addEventListener('click', async () => {
      // Hide previous errors
      errorBanner.style.display = 'none';

      // Get values
      const firstName = container.querySelector('#ms-first-name').value.trim();
      const lastName = container.querySelector('#ms-last-name').value.trim();
      const email = emailInput.value.trim();
      const password = passwordInput.value;
      const suburbSelect = container.querySelector('#ms-suburb');
      const suburbId = suburbSelect.value;
      const suburbName = suburbSelect.options[suburbSelect.selectedIndex]?.text || '';
      const confirmLocation = container.querySelector('#ms-confirm-location').checked;
      const confirmCreative = container.querySelector('#ms-confirm-creative').checked;

      // Validation
      if (!firstName || !lastName) {
        showError(errorBanner, 'Please enter your first and last name');
        return;
      }

      if (!email || !isValidEmail(email)) {
        showError(errorBanner, 'Please enter a valid email address');
        emailInput.classList.add('error');
        return;
      }

      if (!suburbId) {
        showError(errorBanner, 'Please select your suburb');
        return;
      }

      if (!password || !isValidPassword(password)) {
        showError(errorBanner, 'Password must be at least 8 characters');
        passwordInput.classList.add('error');
        return;
      }

      if (!confirmLocation) {
        showError(errorBanner, 'Please confirm that you live or work within the Blue Mountains');
        return;
      }

      if (!confirmCreative) {
        showError(errorBanner, 'Please confirm that you work in the creative industries');
        return;
      }

      // Disable submit button
      submitBtn.disabled = true;
      submitBtn.textContent = 'Creating account...';

      try {
        // Generate slug for member profile
        // Individual types use firstname-lastname, business types set slug during onboarding
        const isBusinessType = ['small-business', 'large-business', 'not-for-profit', 'spaces-suppliers'].includes(membershipType);
        const slug = isBusinessType ? '' : generateSlug(firstName, lastName);

        // Get the plan and price IDs for this membership type
        const typeInfo = MEMBERSHIP_TYPES[membershipType];
        const priceId = billingFrequency === 'yearly'
          ? typeInfo.yearlyPriceId
          : typeInfo.monthlyPriceId;

        // Step 1: Create member without plan (faster)
        const signupResult = await window.$memberstackDom.signupMemberEmailPassword({
          email: email,
          password: password,
          customFields: {
            'first-name': firstName,
            'last-name': lastName,
            'slug': slug,
            'suburb': suburbName,
            'suburb-id': suburbId,
            'membership-type': membershipType,
            'billing-frequency': billingFrequency,
            'onboarding-complete': 'false'
          }
        });

        console.log('Signup result:', signupResult);

        if (signupResult.data && signupResult.data.member) {
          // Step 2: Redirect to checkout for the plan
          submitBtn.textContent = 'Redirecting to checkout...';

          // Use Memberstack's purchase method to redirect to Stripe checkout
          // After successful payment, redirect to onboarding page
          await window.$memberstackDom.purchasePlansWithCheckout({
            priceId: priceId,
            successUrl: window.location.origin + '/profile/onboarding'
          });
        } else {
          throw new Error('Signup failed - no member data returned');
        }

      } catch (error) {
        console.error('Signup error:', error);
        submitBtn.disabled = false;
        submitBtn.textContent = 'Create Account & Continue to Payment';

        // Handle specific Memberstack errors
        let errorMessage = 'An error occurred. Please try again.';

        if (error.message) {
          if (error.message.includes('already exists') || error.message.includes('already registered')) {
            errorMessage = 'An account with this email already exists. Please log in instead.';
          } else if (error.message.includes('password')) {
            errorMessage = 'Password does not meet requirements. Please use at least 8 characters.';
          } else {
            errorMessage = error.message;
          }
        }

        showError(errorBanner, errorMessage);
      }
    });
  }

  // Show error message
  function showError(banner, message) {
    banner.textContent = message;
    banner.style.display = 'block';
    banner.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  // ============================================
  // LOGGED-IN VISITORS (rejoin / payment problem)
  // ============================================

  // Stripe's no-code customer portal login: enter the membership email, get a
  // code, update the card. No site login needed. Same link as the member nav.
  const STRIPE_PORTAL_LOGIN_URL = 'https://billing.stripe.com/p/login/00gbLyawv9gudgI8ww';

  // Free access plans that say nothing about whether someone is a paying member
  // (Brand Kit access, Admin). Ignored when deciding what a visitor should see.
  const ADD_ON_PLAN_IDS = ['pln_brand-kit-access-03pk030u', 'pln_admin-o4hk0j5b'];

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // What should a LOGGED-IN visitor to this page see?
  //   'rejoin'          no plan at all, or every plan cancelled (a lapsed member coming back)
  //   'payment-failing' a renewal is failing: do NOT start a second checkout, send them to fix the card
  //   'active'          has a paying plan: nothing to buy, send them to their landing page
  // Any status we don't recognise counts as 'active', the safe answer: the worst
  // outcome is a redirect, never a second subscription.
  function classifyMemberPlans(member) {
    const connections = ((member && member.planConnections) || [])
      .filter((c) => !(c && ADD_ON_PLAN_IDS.includes(c.planId)));
    if (connections.length === 0) return 'rejoin';

    let failing = false;
    let allCancelled = true;
    for (const c of connections) {
      const status = String((c && c.status) || '').toUpperCase();
      if (status === 'CANCELED' || status === 'CANCELLED') continue;
      allCancelled = false;
      if (status === 'REQUIRES_PAYMENT' || status === 'PAST_DUE' || status === 'UNPAID') {
        failing = true;
      } else {
        return 'active'; // ACTIVE, TRIALING, or anything unrecognised
      }
    }
    if (allCancelled) return 'rejoin';
    return failing ? 'payment-failing' : 'active';
  }

  // Lapsed member coming back: the plan and billing they clicked are already in
  // the URL, so skip the account form and go straight to checkout on a click.
  function renderRejoin(container, member, membershipType, billingFrequency) {
    const typeInfo = MEMBERSHIP_TYPES[membershipType];
    const billingLabel = billingFrequency === 'yearly' ? 'Yearly' : 'Monthly';
    const priceId = billingFrequency === 'yearly' ? typeInfo.yearlyPriceId : typeInfo.monthlyPriceId;
    const firstName = escapeHtml((member.customFields && member.customFields['first-name']) || '');

    container.innerHTML = `
      <div class="ms-container">
        <div class="ms-header">
          <h2>WELCOME BACK</h2>
          <div class="ms-membership-badge">${typeInfo.name} - ${billingLabel}</div>
        </div>

        <div class="ms-form">
          <div class="ms-error-banner" id="ms-error-banner" style="display: none;"></div>

          <div class="ms-info-box">
            <p>Hi ${firstName || 'there'}, you're about to rejoin MTNS MADE. Your profile and projects come back once your payment goes through.</p>
          </div>

          <button type="button" class="ms-btn" id="ms-rejoin-btn">Continue to payment</button>

          <div class="ms-login-link">
            Want a different membership? <a href="/join/type">Choose again</a>
          </div>
        </div>
      </div>
    `;

    const btn = container.querySelector('#ms-rejoin-btn');
    const banner = container.querySelector('#ms-error-banner');
    btn.addEventListener('click', async () => {
      banner.style.display = 'none';
      btn.disabled = true;
      btn.textContent = 'Redirecting to checkout...';
      try {
        await window.$memberstackDom.purchasePlansWithCheckout({
          priceId: priceId,
          successUrl: window.location.origin + '/profile/start'
        });
      } catch (error) {
        console.error('Rejoin checkout error:', error);
        btn.disabled = false;
        btn.textContent = 'Continue to payment';
        showError(banner, (error && error.message) || 'Something went wrong. Please try again, or email support@mtnsmade.com.au.');
      }
    });
  }

  // A renewal payment is failing. They are still a member, so offer the fix
  // (update the card) instead of a second subscription.
  function renderPaymentFailing(container) {
    container.innerHTML = `
      <div class="ms-container">
        <div class="ms-header">
          <h2>YOUR PAYMENT NEEDS ATTENTION</h2>
        </div>

        <div class="ms-form">
          <div class="ms-info-box">
            <p>Your membership renewal didn't go through, so you don't need to sign up again. Update your card with Stripe and your membership carries on.</p>
          </div>

          <a class="ms-btn" href="${STRIPE_PORTAL_LOGIN_URL}" target="_blank" rel="noopener" style="display: block; text-align: center; text-decoration: none; box-sizing: border-box;">Update payment method</a>

          <div class="ms-login-link">
            Need a hand? <a href="mailto:support@mtnsmade.com.au">Email support</a>
          </div>
        </div>
      </div>
    `;
  }

  // Render error state
  function renderError(container, message) {
    container.innerHTML = `
      <div class="ms-container">
        <div class="ms-form">
          <div class="ms-error-banner" style="display: block;">
            ${message}
          </div>
          <p style="text-align: center; margin-top: 20px;">
            <a href="/join/type" style="color: #333; font-weight: 600;">Choose a membership type</a>
          </p>
        </div>
      </div>
    `;
  }

  // Initialize
  async function init() {
    const container = document.querySelector('.multi-signup-form');
    if (!container) {
      console.warn('Could not find .multi-signup-form container');
      return;
    }

    // Add styles
    const styleEl = document.createElement('style');
    styleEl.textContent = styles;
    document.head.appendChild(styleEl);

    // Show loading state
    container.innerHTML = '<div class="ms-loading">Loading...</div>';

    // Get membership type and billing from URL
    const { type: membershipType, billing: billingFrequency } = getSignupParamsFromUrl();

    if (!membershipType) {
      renderError(container, 'No membership type specified. Please select a membership type first.');
      return;
    }

    try {
      // Wait for Memberstack to load
      await waitForMemberstack();

      // Check if already logged in
      const { data: member } = await window.$memberstackDom.getCurrentMember();
      if (member) {
        // Already logged in. What happens next depends on their plans: a lapsed
        // member rejoins here, someone with a failing payment is shown how to
        // fix it, and everyone else goes to their member landing page.
        // (That page was /member/dashboard, which does not exist: found 2026-12-15.)
        const state = classifyMemberPlans(member);
        if (state === 'rejoin') {
          renderRejoin(container, member, membershipType, billingFrequency);
        } else if (state === 'payment-failing') {
          renderPaymentFailing(container);
        } else {
          window.location.href = '/profile/start';
        }
        return;
      }

      // Render the form
      renderForm(container, membershipType, billingFrequency);

    } catch (error) {
      console.error('Error initializing signup form:', error);
      renderError(container, 'Error loading signup form. Please refresh the page.');
    }
  }

  // Run when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
