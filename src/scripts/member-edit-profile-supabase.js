// Member Edit Profile Script - Supabase Version
// Single-page form for editing member profile information
// Uses Supabase for data storage and image uploads
// Replaces Memberstack JSON, Zapier, and Uploadcare

(function() {
  console.log('Member edit profile Supabase script loaded');

  // ============================================
  // CONFIGURATION
  // ============================================
  const SUPABASE_URL = 'https://epszwomtxkpjegbjbixr.supabase.co';
  const SUPABASE_ANON_KEY = 'sb_publishable_567NLTP3qU8_ONMFs44eow_WoNrIlCH';

  // Calls an edge function that checks the Memberstack login server-side.
  // Throws on a non-2xx reply (the error carries .status).
  async function memberFn(name, payload) {
    const ms = window.$memberstackDom;
    const token = (ms && typeof ms.getMemberCookie === 'function' ? await ms.getMemberCookie() : '') || '';
    const res = await fetch(`${SUPABASE_URL}/functions/v1/${name}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'apikey': SUPABASE_ANON_KEY,
        'X-Member-Token': token
      },
      body: JSON.stringify(payload)
    });
    const body = await res.json().catch(() => ({}));
    if (res.status === 401) window.dispatchEvent(new CustomEvent('mtns:login-expired'));
    if (!res.ok || body.success === false) {
      const err = new Error(body.error || `${name} failed`);
      err.status = res.status;
      throw err;
    }
    return body;
  }

  // Uploads a file to the member's own folder through a signed URL.
  // `path` is the file name after the member's folder; returns the public URL.
  async function signedUpload(bucket, path, file) {
    const signed = await memberFn('member-upload', { action: 'sign', bucket, path });
    const { error } = await supabase.storage
      .from(bucket)
      .uploadToSignedUrl(signed.path, signed.token, file, { cacheControl: '3600', contentType: file.type || undefined });
    if (error) throw error;
    return signed.publicUrl;
  }

  // The member's own record goes through the member-self edge function,
  // which checks the Memberstack login server-side. Returns { data, error }
  // like a Supabase query so callers keep their existing handling.
  async function selfQuery(action, payload = {}) {
    try {
      const ms = window.$memberstackDom;
      const token = (ms && typeof ms.getMemberCookie === 'function' ? await ms.getMemberCookie() : '') || '';
      const res = await fetch(`${SUPABASE_URL}/functions/v1/member-self`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
          'apikey': SUPABASE_ANON_KEY,
          'X-Member-Token': token
        },
        body: JSON.stringify({ action, ...payload })
      });
      const body = await res.json().catch(() => ({}));
      if (res.status === 401) window.dispatchEvent(new CustomEvent('mtns:login-expired'));
      if (!res.ok) return { data: null, error: { message: body.error || `member-self ${action} failed`, status: res.status } };
      return { data: 'member' in body ? body.member : body, error: null };
    } catch (error) {
      return { data: null, error };
    }
  }

  const STORAGE_BUCKET = 'member-images';

  // Membership type classifications
  const BUSINESS_TYPES = ['small-business', 'large-business', 'not-for-profit', 'partner', 'spaces-suppliers'];
  const SPACES_SUPPLIERS_TYPE = 'spaces-suppliers';

  // Not actually in the Blue Mountains LGA (R-015 / ticket 11802ecb, Hannah
  // 2026-09-04) - kept in the suburbs table itself since existing members
  // already have profiles set to one of these, but excluded from the
  // selectable options below so no one new can pick them. A member who
  // already has one of these as their current suburb still sees it in their
  // own dropdown (see the filter at the render site) so editing the rest of
  // their profile doesn't silently blank it out.
  const EXCLUDED_SUBURB_NAMES = ['Bilpin', 'Penrith'];
  const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  // ============================================
  // STATE
  // ============================================
  let supabase = null;
  let memberData = null;  // Memberstack data
  let supabaseMember = null;  // Supabase member record
  let categories = { directories: [], subDirectories: [], spaceCategories: [], supplierCategories: [] };
  let suburbs = [];
  let formData = {
    firstName: '',
    lastName: '',
    email: '',
    profileImageUrl: '',
    profileImageFile: null,
    featureImageUrl: '',
    featureImageFile: null,
    bio: '',
    businessName: '',
    suburb: null,
    businessAddress: '',
    displayAddress: false,
    openingHours: {
      monday: '', tuesday: '', wednesday: '', thursday: '',
      friday: '', saturday: '', sunday: ''
    },
    displayOpeningHours: false,
    spaceOrSupplier: null,
    chosenDirectories: [],
    spaceCategories: [],
    supplierCategories: [],
    website: '',
    instagram: '',
    facebook: '',
    linkedin: '',
    tiktok: '',
    youtube: ''
  };

  // ============================================
  // STYLES
  // ============================================
  const styles = `
    .ep-container {
      font-family: inherit;
      width: 100%;
      max-width: 700px;
      margin: 0 auto;
    }
    .ep-form {
      background: #fff;
      border-radius: 8px;
      padding: 32px;
      border: 1px solid #e0e0e0;
    }
    @media (max-width: 600px) {
      .ep-form {
        padding: 24px 16px;
      }
    }
    .ep-section {
      margin-bottom: 32px;
      padding-bottom: 32px;
      border-bottom: 1px solid #e0e0e0;
    }
    .ep-section:last-of-type {
      border-bottom: none;
      margin-bottom: 0;
      padding-bottom: 0;
    }
    .ep-section-title {
      font-size: 18px;
      font-weight: 600;
      color: #333;
      margin: 0 0 8px 0;
    }
    .ep-section-description {
      font-size: 14px;
      color: #666;
      margin: 0 0 24px 0;
      line-height: 1.5;
    }
    .ep-form-field {
      margin-bottom: 20px;
    }
    .ep-form-field label {
      display: block;
      font-size: 14px;
      font-weight: 600;
      color: #333;
      margin-bottom: 8px;
      text-align: left;
    }
    .ep-form-field label span.required {
      color: #dc3545;
    }
    .ep-form-field .ep-hint {
      font-size: 12px;
      color: #666;
      margin-top: 4px;
    }
    .ep-compression-status {
      font-size: 12px;
      margin-top: 4px;
      min-height: 18px;
    }
    .ep-compression-status.compressing {
      color: #0066cc;
    }
    .ep-compression-status.success {
      color: #28a745;
    }
    .ep-form-input {
      width: 100%;
      padding: 12px 14px;
      border: 1px solid #ddd;
      border-radius: 4px;
      font-size: 14px;
      font-family: inherit;
      box-sizing: border-box;
      transition: border-color 0.2s;
    }
    .ep-form-input:focus {
      outline: none;
      border-color: #333;
    }
    .ep-form-input.error {
      border-color: #dc3545;
    }
    .ep-form-input[readonly] {
      background: #f5f5f5;
      color: #666;
      cursor: not-allowed;
    }
    textarea.ep-form-input {
      min-height: 120px;
      resize: vertical;
    }
    .ep-image-upload {
      border: 2px dashed #ddd;
      border-radius: 8px;
      padding: 32px;
      text-align: center;
      cursor: pointer;
      transition: border-color 0.2s, background 0.2s;
      position: relative;
    }
    .ep-image-upload:hover {
      border-color: #999;
      background: #fafafa;
    }
    .ep-image-upload.has-image {
      padding: 0;
      border-style: solid;
    }
    .ep-image-upload input[type="file"] {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      opacity: 0;
      cursor: pointer;
    }
    .ep-image-upload-text {
      color: #666;
      font-size: 14px;
    }
    .ep-image-upload-text strong {
      color: #333;
    }
    .ep-image-preview {
      width: 100%;
      max-height: 200px;
      object-fit: cover;
      border-radius: 6px;
    }
    .ep-image-preview.profile {
      width: 150px;
      height: 150px;
      border-radius: 50%;
      margin: 0 auto;
      display: block;
    }
    .ep-image-remove {
      position: absolute;
      top: 8px;
      right: 8px;
      background: rgba(0,0,0,0.7);
      color: #fff;
      border: none;
      width: 28px;
      height: 28px;
      border-radius: 50%;
      cursor: pointer;
      font-size: 16px;
      line-height: 1;
    }
    .ep-image-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px;
    }
    @media (max-width: 600px) {
      .ep-image-row {
        grid-template-columns: 1fr;
      }
    }
    .ep-category-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
      gap: 8px;
    }
    .ep-category-item {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      border: 1px solid #e0e0e0;
      border-radius: 4px;
      cursor: pointer;
      transition: all 0.2s;
      font-size: 13px;
    }
    .ep-category-item:hover {
      background: #f5f5f5;
    }
    .ep-category-item.selected {
      background: #333;
      color: #fff;
      border-color: #333;
    }
    .ep-category-item input {
      display: none;
    }
    .ep-radio-group {
      display: flex;
      gap: 16px;
      margin-bottom: 24px;
    }
    .ep-radio-item {
      flex: 1;
      padding: 16px;
      border: 2px solid #e0e0e0;
      border-radius: 8px;
      cursor: pointer;
      text-align: center;
      transition: all 0.2s;
    }
    .ep-radio-item:hover {
      border-color: #999;
    }
    .ep-radio-item.selected {
      border-color: #333;
      background: #f5f5f5;
    }
    .ep-radio-item input {
      display: none;
    }
    .ep-radio-item-title {
      font-weight: 600;
      color: #333;
      margin-bottom: 4px;
    }
    .ep-radio-item-desc {
      font-size: 12px;
      color: #666;
    }
    .ep-hours-grid {
      display: grid;
      gap: 12px;
    }
    .ep-hours-row {
      display: grid;
      grid-template-columns: 100px 1fr;
      gap: 12px;
      align-items: center;
    }
    .ep-hours-day {
      font-size: 14px;
      font-weight: 500;
      color: #333;
    }
    .ep-hours-input {
      padding: 10px 12px;
      border: 1px solid #ddd;
      border-radius: 4px;
      font-size: 14px;
      font-family: inherit;
    }
    .ep-toggle-field {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 16px;
      background: #f8f9fa;
      border-radius: 8px;
      margin-bottom: 16px;
    }
    .ep-toggle-label {
      font-size: 14px;
      color: #333;
    }
    .ep-toggle {
      position: relative;
      width: 48px;
      height: 26px;
    }
    .ep-toggle input {
      opacity: 0;
      width: 0;
      height: 0;
    }
    .ep-toggle-slider {
      position: absolute;
      cursor: pointer;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background-color: #ccc;
      transition: 0.3s;
      border-radius: 26px;
    }
    .ep-toggle-slider:before {
      position: absolute;
      content: "";
      height: 20px;
      width: 20px;
      left: 3px;
      bottom: 3px;
      background-color: white;
      transition: 0.3s;
      border-radius: 50%;
    }
    .ep-toggle input:checked + .ep-toggle-slider {
      background-color: #333;
    }
    .ep-toggle input:checked + .ep-toggle-slider:before {
      transform: translateX(22px);
    }
    .ep-links-grid {
      display: grid;
      gap: 16px;
    }
    .ep-link-field {
      display: grid;
      grid-template-columns: 120px 1fr;
      gap: 12px;
      align-items: center;
    }
    .ep-link-label {
      font-size: 14px;
      font-weight: 500;
      color: #333;
    }
    .ep-btn-row {
      display: flex;
      gap: 12px;
      margin-top: 32px;
    }
    .ep-btn {
      background: #333;
      color: #fff;
      border: none;
      padding: 14px 28px;
      border-radius: 4px;
      cursor: pointer;
      font-size: 16px;
      font-weight: 600;
      transition: background 0.2s;
      flex: 1;
    }
    .ep-btn:hover {
      background: #555;
    }
    .ep-btn:disabled {
      background: #999;
      cursor: not-allowed;
    }
    .ep-btn-secondary {
      background: #fff;
      color: #333;
      border: 1px solid #333;
    }
    .ep-btn-secondary:hover {
      background: #f5f5f5;
    }
    .ep-loading {
      text-align: center;
      padding: 60px 20px;
      color: #666;
    }
    .ep-error-banner {
      background: #f8d7da;
      border: 1px solid #f5c6cb;
      color: #721c24;
      padding: 12px 16px;
      border-radius: 4px;
      margin-bottom: 20px;
      font-size: 14px;
    }
    .ep-success-banner {
      background: #d4edda;
      border: 1px solid #c3e6cb;
      color: #155724;
      padding: 12px 16px;
      border-radius: 4px;
      margin-bottom: 20px;
      font-size: 14px;
      text-align: center;
    }
    .ep-char-count {
      font-size: 12px;
      color: #666;
      text-align: right;
      margin-top: 4px;
    }
    .ep-selected-count {
      font-size: 12px;
      color: #666;
      margin-top: 8px;
    }
    .ep-parent-categories {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 16px;
    }
    .ep-parent-btn {
      padding: 8px 16px;
      border: 1px solid #333;
      border-radius: 20px;
      background: #fff;
      color: #333;
      cursor: pointer;
      font-size: 14px;
      transition: all 0.2s;
    }
    .ep-parent-btn:hover {
      background: #f5f5f5;
    }
    .ep-parent-btn.active {
      background: #333;
      color: #fff;
    }
    .ep-child-categories {
      display: none;
      flex-wrap: wrap;
      gap: 8px;
      padding: 16px;
      background: #f9f9f9;
      border-radius: 8px;
      margin-top: 12px;
    }
    .ep-child-categories.visible {
      display: flex;
    }
    .ep-child-btn {
      padding: 6px 14px;
      border: 1px solid #ddd;
      border-radius: 16px;
      background: #fff;
      color: #333;
      cursor: pointer;
      font-size: 13px;
      transition: all 0.2s;
    }
    .ep-child-btn:hover {
      border-color: #999;
    }
    .ep-child-btn.selected {
      border-color: #007bff;
      color: #007bff;
    }
    .ep-selected-categories {
      margin-top: 16px;
      padding: 12px;
      background: #f0f0f0;
      border-radius: 8px;
    }
    .ep-selected-categories h5 {
      margin: 0 0 8px 0;
      font-size: 12px;
      font-weight: 600;
      color: #666;
      text-transform: uppercase;
    }
    .ep-selected-list {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .ep-selected-tag {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      background: #333;
      color: #fff;
      border-radius: 12px;
      font-size: 12px;
    }
    .ep-selected-tag button {
      background: none;
      border: none;
      color: #fff;
      cursor: pointer;
      padding: 0;
      font-size: 14px;
      line-height: 1;
    }
    .ep-field-error {
      color: #dc3545;
      font-size: 12px;
      margin-top: 4px;
    }
    .ep-suburb-search {
      position: relative;
    }
    .ep-suburb-dropdown {
      position: absolute;
      top: 100%;
      left: 0;
      right: 0;
      max-height: 200px;
      overflow-y: auto;
      background: #fff;
      border: 1px solid #ddd;
      border-radius: 4px;
      box-shadow: 0 4px 12px rgba(0,0,0,0.1);
      z-index: 100;
      display: none;
    }
    .ep-suburb-dropdown.visible {
      display: block;
    }
    .ep-suburb-option {
      padding: 10px 14px;
      cursor: pointer;
      font-size: 14px;
    }
    .ep-suburb-option:hover {
      background: #f5f5f5;
    }
  `;

  // ============================================
  // UTILITY FUNCTIONS
  // ============================================

  function waitForDependencies() {
    return new Promise((resolve, reject) => {
      let attempts = 0;
      const maxAttempts = 50;
      const check = setInterval(() => {
        attempts++;
        if (window.$memberstackDom && window.supabase) {
          clearInterval(check);
          resolve();
        } else if (attempts >= maxAttempts) {
          clearInterval(check);
          reject(new Error('Dependencies not loaded'));
        }
      }, 100);
    });
  }

  function isBusinessType(type) {
    return BUSINESS_TYPES.includes(type);
  }

  function isSpacesSuppliers(type) {
    return type === SPACES_SUPPLIERS_TYPE;
  }

  // Membership type slug -> display name. Partner has no billing plan
  // (manually assigned) so it never appears as a self-serve option here.
  const MEMBERSHIP_TYPE_NAMES = {
    'emerging': 'Emerging',
    'professional': 'Professional',
    'not-for-profit': 'Not For Profit',
    'small-business': 'Small Business',
    'large-business': 'Large Business',
    'spaces-suppliers': 'Spaces / Suppliers',
    'partner': 'Partner',
  };

  // Whether the member has ANY plan connection at all (active, trialing, or
  // payment-retry) - not just a currently-active one. The Stripe Customer
  // Portal has something to manage as long as a subscription exists, even a
  // struggling one; it's only truly empty for someone mid-signup who never
  // completed checkout (no plan attached yet at all).
  function hasAnyPlanConnection() {
    return Array.isArray(memberData?.planConnections) && memberData.planConnections.length > 0;
  }

  function renderMembershipTypeSection() {
    const slug = memberData?.customFields?.['membership-type'] || '';
    const typeName = MEMBERSHIP_TYPE_NAMES[slug] || 'Not set';

    if (hasAnyPlanConnection()) {
      return `
        <div class="ep-section" id="membership-type">
          <h3 class="ep-section-title">Membership Type</h3>
          <p class="ep-section-description">Current plan: <strong>${escapeHtml(typeName)}</strong></p>
          <button type="button" class="ep-btn ep-btn-secondary" id="ep-manage-membership-btn">Manage / Change Membership Type</button>
          <p class="ep-section-description" style="margin-top:8px;font-size:13px;">Opens Stripe's secure billing portal, where you can switch tiers, update your payment method, or view invoices.</p>
        </div>
      `;
    }

    return `
      <div class="ep-section" id="membership-type">
        <h3 class="ep-section-title">Membership Type</h3>
        <p class="ep-section-description">Your membership isn't fully set up yet - you'll need to complete checkout before you can manage your plan here.</p>
        <a href="/join" class="ep-btn ep-btn-secondary" style="text-decoration:none;display:inline-block;">Complete Your Membership</a>
      </div>
    `;
  }

  // Social media URL normalization
  const SOCIAL_PLATFORMS = {
    instagram: {
      baseUrl: 'https://www.instagram.com/',
      patterns: [/instagram\.com\/([^\/\?]+)/i, /^@?([a-zA-Z0-9._]+)$/]
    },
    facebook: {
      baseUrl: 'https://www.facebook.com/',
      patterns: [/facebook\.com\/([^\/\?]+)/i, /^([a-zA-Z0-9.]+)$/]
    },
    linkedin: {
      baseUrl: 'https://www.linkedin.com/in/',
      patterns: [/linkedin\.com\/(in|company)\/([^\/\?]+)/i, /^([a-zA-Z0-9-]+)$/]
    },
    tiktok: {
      baseUrl: 'https://www.tiktok.com/@',
      patterns: [/tiktok\.com\/@?([^\/\?]+)/i, /^@?([a-zA-Z0-9._]+)$/]
    },
    youtube: {
      baseUrl: 'https://www.youtube.com/',
      patterns: [/youtube\.com\/(channel|c|user|@)\/([^\/\?]+)/i, /youtube\.com\/([^\/\?]+)/i, /^@?([a-zA-Z0-9_-]+)$/]
    }
  };

  function normalizeUrl(value, platform = null) {
    if (!value || !value.trim()) {
      return { valid: true, url: '' };
    }

    value = value.trim();

    if (value.includes(' ')) {
      return { valid: false, error: 'Please enter only one URL (no spaces)' };
    }

    const httpCount = (value.match(/https?:\/\//gi) || []).length;
    if (httpCount > 1) {
      return { valid: false, error: 'Please enter only one URL' };
    }

    if (/^https?:\/\//i.test(value)) {
      try {
        new URL(value);
        return { valid: true, url: value };
      } catch {
        return { valid: false, error: 'Invalid URL format' };
      }
    }

    if (platform === 'website') {
      if (/^[a-zA-Z0-9][a-zA-Z0-9-]*\.[a-zA-Z]{2,}/.test(value)) {
        return { valid: true, url: 'https://' + value };
      }
      return { valid: false, error: 'Please enter a full website URL' };
    }

    if (platform && SOCIAL_PLATFORMS[platform]) {
      const config = SOCIAL_PLATFORMS[platform];

      if (value.toLowerCase().includes(platform.toLowerCase() + '.com')) {
        return { valid: true, url: 'https://' + value.replace(/^(https?:\/\/)?/i, '') };
      }

      for (const pattern of config.patterns) {
        const match = value.match(pattern);
        if (match) {
          const username = match[match.length - 1];
          if (username.toLowerCase() === platform.toLowerCase()) {
            return { valid: false, error: `Please enter your ${platform} profile URL or username` };
          }
          return { valid: true, url: config.baseUrl + username.replace(/^@/, '') };
        }
      }

      return { valid: false, error: `Please enter a valid ${platform} URL or username` };
    }

    return { valid: false, error: 'Invalid URL' };
  }

  function validateSocialLinks() {
    const errors = [];
    const platforms = ['website', 'instagram', 'facebook', 'linkedin', 'tiktok', 'youtube'];

    platforms.forEach(platform => {
      const value = formData[platform];
      if (value && value.trim()) {
        const result = normalizeUrl(value, platform);
        if (!result.valid) {
          errors.push({ platform, error: result.error });
        } else {
          formData[platform] = result.url;
        }
      }
    });

    return errors;
  }

  function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  // ============================================
  // SUPABASE OPERATIONS
  // ============================================

  async function loadCategories() {
    try {
      const { data: directories } = await supabase
        .from('directories')
        .select('id, name, slug')
        .order('display_order');

      const { data: subDirectories } = await supabase
        .from('sub_directories')
        .select('id, name, slug, directory_id')
        .order('name');

      const { data: spaceCategories } = await supabase
        .from('creative_space_categories')
        .select('id, name, slug')
        .order('name');

      const { data: supplierCategories } = await supabase
        .from('supplier_categories')
        .select('id, name, slug')
        .order('name');

      categories = {
        directories: directories || [],
        subDirectories: subDirectories || [],
        spaceCategories: spaceCategories || [],
        supplierCategories: supplierCategories || []
      };

      return categories;
    } catch (error) {
      console.error('Error loading categories:', error);
      throw error;
    }
  }

  async function loadAllSuburbs() {
    try {
      const { data, error } = await supabase
        .from('suburbs')
        .select('id, name')
        .order('name');

      if (error) throw error;

      suburbs = data || [];
      return suburbs;
    } catch (error) {
      console.error('Error loading suburbs:', error);
      return [];
    }
  }

  async function loadMemberData(memberstackId) {
    try {
      // Load member. The membership type is embedded (not just the id) because
      // save() reads supabaseMember.membership_type.slug to decide whether the
      // display name is the business name or the personal name. Without this
      // embed that value was always empty, so every business member's save
      // overwrote their name with first + last name (found 2026-10-15).
      let { data: member, error } = await selfQuery('get');
      if (!error && !member) error = { message: 'Member record not found' };

      console.log('Loaded member data:', member, error);

      if (error) {
        console.error('Error loading member:', error);
        throw error;
      }

      if (error) throw error;
      if (!member) return null;

      supabaseMember = member;

      // Load member's sub-directories
      const { data: memberSubDirs } = await supabase
        .from('member_sub_directories')
        .select('sub_directory_id')
        .eq('member_id', member.id);

      // Load member's space categories
      const { data: memberSpaceCats } = await supabase
        .from('member_space_categories')
        .select('space_category_id')
        .eq('member_id', member.id);

      // Load member's supplier categories
      const { data: memberSupplierCats } = await supabase
        .from('member_supplier_categories')
        .select('supplier_category_id')
        .eq('member_id', member.id);

      // Populate formData
      formData.firstName = member.first_name || '';
      formData.lastName = member.last_name || '';
      formData.email = member.email || '';
      formData.profileImageUrl = member.profile_image_url || '';
      formData.featureImageUrl = member.header_image_url || '';
      formData.bio = member.bio || '';
      formData.businessName = member.business_name || '';
      formData.businessAddress = member.business_address || '';
      formData.displayAddress = member.show_address || false;
      formData.displayOpeningHours = member.show_opening_hours || false;

      // Suburb - find from loaded suburbs list
      if (member.suburb_id) {
        const suburb = suburbs.find(s => s.id === member.suburb_id);
        if (suburb) {
          formData.suburb = {
            id: suburb.id,
            name: suburb.name
          };
        }
      }

      // Opening hours
      DAYS_OF_WEEK.forEach(day => {
        formData.openingHours[day.toLowerCase()] = member[`opening_${day.toLowerCase()}`] || '';
      });

      // Space/Supplier type
      if (member.is_creative_space) {
        formData.spaceOrSupplier = 'space';
      } else if (member.is_supplier) {
        formData.spaceOrSupplier = 'supplier';
      }

      // Categories
      formData.chosenDirectories = (memberSubDirs || []).map(d => d.sub_directory_id);
      formData.spaceCategories = (memberSpaceCats || []).map(c => c.space_category_id);
      formData.supplierCategories = (memberSupplierCats || []).map(c => c.supplier_category_id);

      // Links
      formData.website = member.website || '';
      formData.instagram = member.instagram || '';
      formData.facebook = member.facebook || '';
      formData.linkedin = member.linkedin || '';
      formData.tiktok = member.tiktok || '';
      formData.youtube = member.youtube || '';

      return member;
    } catch (error) {
      console.error('Error loading member data:', error);
      return null;
    }
  }

  // Compress image to fit under Webflow's 4MB limit
  const MAX_FILE_SIZE = 3 * 1024 * 1024; // hard ceiling (Webflow's limit is 4MB)
  const SKIP_BELOW = 400 * 1024; // already web-sized: upload as is
  const MAX_DIMENSION = 1600; // long edge in pixels; keeps page weight down

  function updateCompressionStatus(type, message, status) {
    const statusEl = document.getElementById(`${type}-compression-status`);
    if (statusEl) {
      statusEl.textContent = message;
      statusEl.className = 'ep-compression-status' + (status ? ` ${status}` : '');
    }
  }

  async function compressImage(file, type) {
    const originalSize = (file.size / 1024 / 1024).toFixed(1);

    // Skip if already under size limit
    if (file.size <= SKIP_BELOW) {
      console.log(`Image ${file.name} is ${originalSize}MB - no compression needed`);
      return { file, compressed: false, originalSize, finalSize: originalSize };
    }

    console.log(`Compressing image ${file.name} from ${originalSize}MB...`);
    updateCompressionStatus(type, `Compressing image (${originalSize}MB)...`, 'compressing');

    return new Promise((resolve, reject) => {
      const img = new Image();
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');

      img.onload = () => {
        let { width, height } = img;

        if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
          const ratio = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        canvas.width = width;
        canvas.height = height;
        ctx.fillStyle = '#ffffff'; // transparent areas turn white, not black, as JPEG
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const tryCompress = (quality) => {
          canvas.toBlob(
            (blob) => {
              if (!blob) {
                reject(new Error('Failed to compress image'));
                return;
              }

              const finalSize = (blob.size / 1024 / 1024).toFixed(1);
              console.log(`Compressed to ${finalSize}MB at quality ${quality}`);

              if (blob.size >= file.size && file.size <= MAX_FILE_SIZE) {

                resolve({ file, compressed: false, originalSize, finalSize: originalSize });

                return;

              }

              if (blob.size <= MAX_FILE_SIZE || quality <= 0.3) {
                const compressedFile = new File([blob], file.name, {
                  type: 'image/jpeg',
                  lastModified: Date.now(),
                });
                resolve({ file: compressedFile, compressed: true, originalSize, finalSize });
              } else {
                tryCompress(quality - 0.1);
              }
            },
            'image/jpeg',
            quality
          );
        };

        tryCompress(0.8);
      };

      img.onerror = () => reject(new Error('Failed to load image for compression'));
      img.src = URL.createObjectURL(file);
    });
  }

  async function uploadImage(file, memberstackId, type) {
    try {
      // Compress image if needed (Webflow has 4MB limit)
      const { file: compressedFile, compressed, originalSize, finalSize } = await compressImage(file, type);

      if (compressed) {
        updateCompressionStatus(type, `Compressed from ${originalSize}MB to ${finalSize}MB`, 'success');
      } else {
        updateCompressionStatus(type, '', '');
      }

      // Delete old images of the same type before uploading the new one.
      // Both the list and the removal are limited to this member's own folder.
      try {
        const listed = await memberFn('member-upload', { action: 'list', bucket: STORAGE_BUCKET });
        const oldFiles = (listed.files || [])
          .filter(f => f.name.startsWith(`${type}_`))
          .map(f => f.name);
        if (oldFiles.length > 0) {
          await memberFn('member-upload', { action: 'remove', bucket: STORAGE_BUCKET, paths: oldFiles });
          console.log(`Deleted ${oldFiles.length} old ${type} image(s)`);
        }
      } catch (deleteError) {
        console.warn('Error deleting old images:', deleteError);
        // Continue with upload even if delete fails
      }

      // Use .jpg extension since we compress to JPEG
      const fileName = `${type}_${Date.now()}.jpg`;
      const publicUrl = await signedUpload(STORAGE_BUCKET, fileName, compressedFile);

      return publicUrl;
    } catch (error) {
      console.error(`Error uploading ${type} image:`, error);
      throw error;
    }
  }

  async function saveProfile() {
    const memberstackId = memberData.id;

    // Upload new images if we have files
    let profileImageUrl = formData.profileImageUrl;
    let featureImageUrl = formData.featureImageUrl;

    if (formData.profileImageFile) {
      try {
        profileImageUrl = await uploadImage(formData.profileImageFile, memberstackId, 'profile');
      } catch (uploadError) {
        console.error('Profile image upload failed:', uploadError);
        const errorMsg = uploadError.message || '';
        if (errorMsg.includes('quota') || errorMsg.includes('storage') || errorMsg.includes('limit')) {
          throw new Error('STORAGE_QUOTA');
        }
        throw new Error('PROFILE_IMAGE_UPLOAD');
      }
    }

    if (formData.featureImageFile) {
      try {
        featureImageUrl = await uploadImage(formData.featureImageFile, memberstackId, 'feature');
      } catch (uploadError) {
        console.error('Feature image upload failed:', uploadError);
        const errorMsg = uploadError.message || '';
        if (errorMsg.includes('quota') || errorMsg.includes('storage') || errorMsg.includes('limit')) {
          throw new Error('STORAGE_QUOTA');
        }
        throw new Error('FEATURE_IMAGE_UPLOAD');
      }
    }

    try {

      // Display name for the name field (membership-type-aware)
      const membershipType = supabaseMember?.membership_type?.slug || '';
      const isBusinessMember = isBusinessType(membershipType);
      const displayName = isBusinessMember
        ? (formData.businessName || `${formData.firstName} ${formData.lastName}`.trim())
        : `${formData.firstName} ${formData.lastName}`.trim();
      // Slug is intentionally NOT regenerated here — it is set once at onboarding and
      // must stay in sync with the Webflow CMS slug (which never updates after creation).

      // Check if profile meets completion criteria
      const hasProfileImage = !!profileImageUrl;
      const hasFeatureImage = !!featureImageUrl;
      const hasBio = formData.bio && formData.bio.length >= 20;
      const hasCategories = formData.chosenDirectories.length > 0 ||
                           formData.spaceCategories.length > 0 ||
                           formData.supplierCategories.length > 0;
      const hasLocation = !!formData.suburb?.id;

      const isProfileComplete = hasProfileImage && hasFeatureImage && hasBio && hasCategories && hasLocation;

      // Stamp once, the first time the profile becomes complete - a
      // permanent "date they first completed onboarding" milestone, not a
      // live mirror of the profile_complete boolean. Once set, later edits
      // (even ones that make the profile briefly incomplete again) don't
      // touch it. project-reminder relies on this being a real date to find
      // members who completed their profile 7+ days ago - it was never
      // actually being set by this save path before.
      const profileCompletedAt = supabaseMember?.profile_completed_at
        || (isProfileComplete ? new Date().toISOString() : null);

      console.log('Profile completion check:', {
        hasProfileImage,
        hasFeatureImage,
        hasBio,
        hasCategories,
        hasLocation,
        isProfileComplete,
        profileCompletedAt
      });

      // Build update data
      const updateData = {
        first_name: formData.firstName,
        last_name: formData.lastName,
        name: displayName,
        profile_image_url: profileImageUrl,
        header_image_url: featureImageUrl,
        bio: formData.bio,
        business_name: formData.businessName || null,
        suburb_id: formData.suburb?.id || null,
        show_address: formData.displayAddress,
        show_opening_hours: formData.displayOpeningHours,
        opening_monday: formData.openingHours.monday || null,
        opening_tuesday: formData.openingHours.tuesday || null,
        opening_wednesday: formData.openingHours.wednesday || null,
        opening_thursday: formData.openingHours.thursday || null,
        opening_friday: formData.openingHours.friday || null,
        opening_saturday: formData.openingHours.saturday || null,
        opening_sunday: formData.openingHours.sunday || null,
        website: formData.website || null,
        instagram: formData.instagram || null,
        facebook: formData.facebook || null,
        linkedin: formData.linkedin || null,
        tiktok: formData.tiktok || null,
        youtube: formData.youtube || null,
        is_creative_space: formData.spaceOrSupplier === 'space',
        is_supplier: formData.spaceOrSupplier === 'supplier',
        profile_complete: isProfileComplete,
        profile_completed_at: profileCompletedAt
      };

      // membership_type_id was never set anywhere in this upsert, meaning any
      // member whose FIRST Supabase row gets created through this recovery
      // path (see comment below) ended up with membership_type_id stuck null
      // forever - found 2026-08-31 via a real member (a Memberstack
      // member since July with no Supabase row until they saved this page in
      // August). Resolve it from the same slug already read for display elsewhere
      // in this file; only include it when it actually resolves, so a lookup
      // failure can't clobber an already-correct value on a routine edit.
      const membershipTypeSlug = memberData.customFields?.['membership-type'];
      let resolvedMembershipTypeId;
      if (membershipTypeSlug) {
        const { data: typeRow } = await supabase
          .from('membership_types')
          .select('id')
          .eq('slug', membershipTypeSlug)
          .maybeSingle();
        if (typeRow) resolvedMembershipTypeId = typeRow.id;
      }

      // Upsert member — handles the edge case where the Memberstack webhook
      // failed to create the Supabase record during signup (e.g. Link payment flow).
      // Email, membership type and completion date are set server-side;
      // creates the row if the signup webhook never did
      const { data: savedMember, error: updateError } = await selfQuery('save', {
        fields: {
          first_name: memberData.customFields?.['first-name'] || formData.firstName || null,
          last_name: memberData.customFields?.['last-name'] || formData.lastName || null,
          ...updateData
        }
      });

      if (updateError) throw updateError;

      // Update category associations
      const memberId = savedMember?.id || supabaseMember?.id;

      // Replace this member's category links (checked server-side)
      const { error: catError } = await selfQuery('categories-save', {
        sub_directory_ids: formData.chosenDirectories,
        space_category_ids: formData.spaceCategories,
        supplier_category_ids: formData.supplierCategories
      });
      if (catError) throw new Error(catError.message || 'Could not save categories');

      console.log('Profile saved to Supabase successfully');

      // Trigger sync to Webflow
      await syncToWebflow(memberId);

      console.log('Profile synced to Webflow successfully');
    } catch (error) {
      console.error('Error saving profile:', error);
      throw new Error('DATABASE_SAVE');
    }
  }

  // Sync member data to Webflow via Edge Function
  async function syncToWebflow(memberId) {
    try {
      // Get the full member record to send to the webhook
      const { data: member, error } = await selfQuery('get');

      if (error || !member) {
        console.warn('Failed to fetch member for Webflow sync:', error);
        return;
      }

      // Call the sync-to-webflow edge function directly
      const response = await fetch(`${SUPABASE_URL}/functions/v1/sync-to-webflow`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
          'apikey': SUPABASE_ANON_KEY,
          'X-Member-Token': (typeof window.$memberstackDom?.getMemberCookie === 'function' ? await window.$memberstackDom.getMemberCookie() : '') || '',
        },
        body: JSON.stringify({
          type: 'UPDATE',
          table: 'members',
          schema: 'public',
          record: member,
          old_record: null,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.warn('Webflow sync returned error:', response.status, errorText);
        // Don't throw - profile was saved, sync failure shouldn't break the flow
      } else {
        console.log('Webflow sync completed');
      }
    } catch (error) {
      // Log error but don't fail - profile was already saved to Supabase
      console.warn('Failed to sync to Webflow:', error);
    }
  }

  // ============================================
  // ACTIVITY LOGGING
  // ============================================

  async function logActivity(activityType, entity = null) {
    try {
      const payload = {
        memberstack_id: memberData.id,
        activity_type: activityType,
      };

      if (entity) {
        payload.entity_type = entity.type || null;
        payload.entity_id = entity.id || null;
        payload.entity_name = entity.name || null;
      }

      await memberFn('log-activity', payload);
    } catch (error) {
      // Log error but don't fail the main operation
      console.warn('Failed to log activity:', error);
    }
  }

  // ============================================
  // RENDER FUNCTIONS
  // ============================================

  function renderEditForm(container) {
    const membershipType = memberData?.customFields?.['membership-type'];
    const isBusinessMember = isBusinessType(membershipType);
    const isSpaceSupplier = isSpacesSuppliers(membershipType);

    container.innerHTML = `
      <div class="ep-container">
        <div class="ep-form">
          <div class="ep-error-banner" id="ep-error-banner" style="display: none;"></div>
          <div class="ep-success-banner" id="ep-success-banner" style="display: none;"></div>

          ${renderAboutYouSection()}
          ${isBusinessMember ? renderBusinessDetailsSection() : ''}
          ${renderCategoriesSection(isSpaceSupplier)}
          ${renderLinksSection()}
          ${renderMembershipTypeSection()}

          <div class="ep-btn-row">
            <a href="/profile/start" class="ep-btn ep-btn-secondary" style="text-decoration: none; text-align: center;">Cancel</a>
            <button type="button" class="ep-btn" id="ep-save-btn">Save Changes</button>
          </div>
        </div>
      </div>
    `;

    setupFormHandlers(container, isBusinessMember, isSpaceSupplier);
  }

  function renderAboutYouSection() {
    return `
      <div class="ep-section">
        <h3 class="ep-section-title">About You</h3>
        <p class="ep-section-description">Basic information about you and your creative practice.</p>

        <div class="ep-image-row">
          <div class="ep-form-field">
            <label>Profile Image <span class="required">*</span></label>
            <div class="ep-image-upload" id="profile-upload">
              ${formData.profileImageUrl
                ? `<img src="${formData.profileImageUrl}" class="ep-image-preview profile" alt="Profile preview">
                   <button type="button" class="ep-image-remove" data-remove="profile">&times;</button>`
                : `<input type="file" accept="image/*" id="profile-file-input">
                   <div class="ep-image-upload-text">
                    <strong>Click to upload</strong><br>
                    Square image recommended
                  </div>`
              }
            </div>
            <div class="ep-hint">Square image recommended. Large images will be automatically compressed.</div>
            <div class="ep-compression-status" id="profile-compression-status"></div>
          </div>

          <div class="ep-form-field">
            <label>Feature Image <span class="required">*</span></label>
            <div class="ep-image-upload" id="feature-upload">
              ${formData.featureImageUrl
                ? `<img src="${formData.featureImageUrl}" class="ep-image-preview" alt="Feature preview">
                   <button type="button" class="ep-image-remove" data-remove="feature">&times;</button>`
                : `<input type="file" accept="image/*" id="feature-file-input">
                   <div class="ep-image-upload-text">
                    <strong>Click to upload</strong><br>
                    Landscape image recommended
                  </div>`
              }
            </div>
            <div class="ep-hint">Landscape image recommended. Large images will be automatically compressed.</div>
            <div class="ep-compression-status" id="feature-compression-status"></div>
          </div>
        </div>

        <div class="ep-form-field">
          <label>First Name <span class="required">*</span></label>
          <input type="text" class="ep-form-input" id="ep-first-name" value="${escapeHtml(formData.firstName)}" placeholder="Enter your first name">
        </div>

        <div class="ep-form-field">
          <label>Last Name <span class="required">*</span></label>
          <input type="text" class="ep-form-input" id="ep-last-name" value="${escapeHtml(formData.lastName)}" placeholder="Enter your last name">
        </div>

        <div class="ep-form-field">
          <label>Email Address</label>
          <input type="email" class="ep-form-input" id="ep-email" value="${escapeHtml(formData.email)}" readonly>
          <div class="ep-hint">Email cannot be changed here. Contact support if you need to update it.</div>
        </div>

        <div class="ep-form-field">
          <label>Location <span class="required">*</span></label>
          <select class="ep-form-input" id="ep-suburb-select">
            <option value="">Select your suburb...</option>
            ${suburbs.filter(s => !EXCLUDED_SUBURB_NAMES.includes(s.name) || formData.suburb?.id === s.id).map(s => `<option value="${s.id}" ${formData.suburb?.id === s.id ? 'selected' : ''}>${s.name}</option>`).join('')}
          </select>
        </div>

        <div class="ep-form-field">
          <label>Public Bio <span class="required">*</span></label>
          <textarea class="ep-form-input" id="ep-bio" maxlength="2000" placeholder="Tell us about your creative practice, skills, and what you offer...">${escapeHtml(formData.bio)}</textarea>
          <div class="ep-char-count"><span id="ep-bio-count">${formData.bio.length}</span> / 2000 characters</div>
        </div>
      </div>
    `;
  }

  function renderBusinessDetailsSection() {
    return `
      <div class="ep-section">
        <h3 class="ep-section-title">Business Details</h3>
        <p class="ep-section-description">Information about your business or organization.</p>

        <div class="ep-form-field">
          <label>Business / Trading Name <span class="required">*</span></label>
          <input type="text" class="ep-form-input" id="ep-business-name" value="${escapeHtml(formData.businessName)}" placeholder="Enter your business or trading name">
        </div>

        <div class="ep-form-field">
          <label>Business Address</label>
          <input type="text" class="ep-form-input" id="ep-address" value="${escapeHtml(formData.businessAddress)}" placeholder="Enter your business address">
          <div class="ep-hint">This is where customers can find you</div>
        </div>

        <div class="ep-toggle-field">
          <span class="ep-toggle-label">Display address publicly on my profile</span>
          <label class="ep-toggle">
            <input type="checkbox" id="ep-display-address" ${formData.displayAddress ? 'checked' : ''}>
            <span class="ep-toggle-slider"></span>
          </label>
        </div>

        <div class="ep-form-field">
          <label>Opening Hours</label>
          <div class="ep-hours-grid">
            ${DAYS_OF_WEEK.map(day => `
              <div class="ep-hours-row">
                <span class="ep-hours-day">${day}</span>
                <input type="text" class="ep-hours-input" id="ep-hours-${day.toLowerCase()}"
                  value="${escapeHtml(formData.openingHours[day.toLowerCase()])}"
                  placeholder="e.g., 9am - 5pm or Closed">
              </div>
            `).join('')}
          </div>
        </div>

        <div class="ep-toggle-field">
          <span class="ep-toggle-label">Display opening hours publicly on my profile</span>
          <label class="ep-toggle">
            <input type="checkbox" id="ep-display-hours" ${formData.displayOpeningHours ? 'checked' : ''}>
            <span class="ep-toggle-slider"></span>
          </label>
        </div>
      </div>
    `;
  }

  function renderCategoriesSection(isSpaceSupplier) {
    return `
      <div class="ep-section">
        <h3 class="ep-section-title">Categories</h3>
        <p class="ep-section-description">Select the categories that best describe your work.</p>

        <div id="categories-container">
          ${isSpaceSupplier ? renderSpaceSupplierSelector() : renderDirectoriesSelector()}
        </div>
      </div>
    `;
  }

  function renderSpaceSupplierSelector() {
    return `
      <div class="ep-form-field">
        <label>What type of listing are you? <span class="required">*</span></label>
        <div class="ep-radio-group">
          <label class="ep-radio-item ${formData.spaceOrSupplier === 'space' ? 'selected' : ''}" id="radio-space">
            <input type="radio" name="space-supplier" value="space" ${formData.spaceOrSupplier === 'space' ? 'checked' : ''}>
            <div class="ep-radio-item-title">Creative Space</div>
            <div class="ep-radio-item-desc">Studios, venues, galleries, etc.</div>
          </label>
          <label class="ep-radio-item ${formData.spaceOrSupplier === 'supplier' ? 'selected' : ''}" id="radio-supplier">
            <input type="radio" name="space-supplier" value="supplier" ${formData.spaceOrSupplier === 'supplier' ? 'checked' : ''}>
            <div class="ep-radio-item-title">Supplier</div>
            <div class="ep-radio-item-desc">Materials, services, equipment, etc.</div>
          </label>
        </div>
      </div>
      <div id="space-supplier-categories" style="${formData.spaceOrSupplier ? '' : 'display: none;'}">
        ${formData.spaceOrSupplier === 'space' ? renderSpaceCategories() : ''}
        ${formData.spaceOrSupplier === 'supplier' ? renderSupplierCategories() : ''}
      </div>
    `;
  }

  function renderSpaceCategories() {
    let html = '<div class="ep-category-section"><div style="font-weight:600;margin-bottom:12px;">Select Space Categories</div><div class="ep-category-grid">';
    categories.spaceCategories.forEach(cat => {
      const selected = formData.spaceCategories.includes(cat.id);
      html += `
        <label class="ep-category-item ${selected ? 'selected' : ''}" data-id="${cat.id}">
          <input type="checkbox" value="${cat.id}" ${selected ? 'checked' : ''}>
          ${cat.name}
        </label>
      `;
    });
    html += '</div><div class="ep-selected-count"><span id="space-count">' + formData.spaceCategories.length + '</span> selected</div></div>';
    return html;
  }

  function renderSupplierCategories() {
    let html = '<div class="ep-category-section"><div style="font-weight:600;margin-bottom:12px;">Select Supplier Categories</div><div class="ep-category-grid">';
    categories.supplierCategories.forEach(cat => {
      const selected = formData.supplierCategories.includes(cat.id);
      html += `
        <label class="ep-category-item ${selected ? 'selected' : ''}" data-id="${cat.id}">
          <input type="checkbox" value="${cat.id}" ${selected ? 'checked' : ''}>
          ${cat.name}
        </label>
      `;
    });
    html += '</div><div class="ep-selected-count"><span id="supplier-count">' + formData.supplierCategories.length + '</span> selected</div></div>';
    return html;
  }

  function getCategoryName(id) {
    const dir = categories.subDirectories.find(d => d.id === id);
    return dir ? dir.name : id;
  }

  function renderDirectoriesSelector() {
    let html = '<div class="ep-category-selector">';

    // Parent category buttons
    html += '<div class="ep-parent-categories">';
    categories.directories.forEach(parent => {
      html += `<button type="button" class="ep-parent-btn" data-parent="${parent.id}">${parent.name}</button>`;
    });
    html += '</div>';

    // Child category containers
    categories.directories.forEach(parent => {
      const subDirs = categories.subDirectories.filter(d => d.directory_id === parent.id);
      html += `<div class="ep-child-categories" data-parent="${parent.id}">`;
      subDirs.forEach(dir => {
        const isSelected = formData.chosenDirectories.includes(dir.id);
        html += `<button type="button" class="ep-child-btn ${isSelected ? 'selected' : ''}" data-id="${dir.id}">${dir.name}</button>`;
      });
      html += '</div>';
    });

    // Selected categories display
    html += `
      <div class="ep-selected-categories" id="ep-selected-section" style="${formData.chosenDirectories.length ? '' : 'display: none;'}">
        <h5>Selected Categories</h5>
        <div class="ep-selected-list" id="ep-selected-list"></div>
      </div>
    </div>`;

    return html;
  }

  function renderLinksSection() {
    return `
      <div class="ep-section">
        <h3 class="ep-section-title">External Links</h3>
        <p class="ep-section-description">Add your website and social media links. All fields are optional.</p>

        <div class="ep-links-grid">
          <div class="ep-link-field">
            <span class="ep-link-label">Website</span>
            <input type="url" class="ep-form-input" id="ep-website" value="${escapeHtml(formData.website)}" placeholder="https://yourwebsite.com">
          </div>
          <div class="ep-link-field">
            <span class="ep-link-label">Instagram</span>
            <input type="url" class="ep-form-input" id="ep-instagram" value="${escapeHtml(formData.instagram)}" placeholder="https://instagram.com/username">
          </div>
          <div class="ep-link-field">
            <span class="ep-link-label">Facebook</span>
            <input type="url" class="ep-form-input" id="ep-facebook" value="${escapeHtml(formData.facebook)}" placeholder="https://facebook.com/page">
          </div>
          <div class="ep-link-field">
            <span class="ep-link-label">LinkedIn</span>
            <input type="url" class="ep-form-input" id="ep-linkedin" value="${escapeHtml(formData.linkedin)}" placeholder="https://linkedin.com/in/username">
          </div>
          <div class="ep-link-field">
            <span class="ep-link-label">TikTok</span>
            <input type="url" class="ep-form-input" id="ep-tiktok" value="${escapeHtml(formData.tiktok)}" placeholder="https://tiktok.com/@username">
          </div>
          <div class="ep-link-field">
            <span class="ep-link-label">YouTube</span>
            <input type="url" class="ep-form-input" id="ep-youtube" value="${escapeHtml(formData.youtube)}" placeholder="https://youtube.com/channel">
          </div>
        </div>
      </div>
    `;
  }

  // ============================================
  // SETUP HANDLERS
  // ============================================

  function setupFormHandlers(container, isBusinessMember, isSpaceSupplier) {
    const errorBanner = container.querySelector('#ep-error-banner');
    const successBanner = container.querySelector('#ep-success-banner');
    const saveBtn = container.querySelector('#ep-save-btn');

    setupAboutYouHandlers(container);

    if (isBusinessMember) {
      setupBusinessDetailsHandlers(container);
    }

    setupCategoriesHandlers(container, isSpaceSupplier);
    setupLinksHandlers(container);
    setupMembershipTypeHandlers(container, errorBanner);

    saveBtn.addEventListener('click', async () => {
      errorBanner.style.display = 'none';
      successBanner.style.display = 'none';

      // Validate
      if (!formData.firstName.trim()) {
        showError(errorBanner, 'Please enter your first name');
        return;
      }
      if (!formData.lastName.trim()) {
        showError(errorBanner, 'Please enter your last name');
        return;
      }
      if (!formData.profileImageUrl) {
        showError(errorBanner, 'Please upload a profile image');
        return;
      }
      if (!formData.featureImageUrl) {
        showError(errorBanner, 'Please upload a feature image');
        return;
      }
      if (!formData.suburb) {
        showError(errorBanner, 'Please select your location');
        return;
      }
      if (!formData.bio.trim()) {
        showError(errorBanner, 'Please enter a bio');
        return;
      }
      if (formData.bio.trim().length < 20) {
        showError(errorBanner, 'Please enter at least 20 characters for your bio');
        return;
      }

      if (isBusinessMember && !formData.businessName.trim()) {
        showError(errorBanner, 'Please enter your business name');
        return;
      }

      if (isSpaceSupplier) {
        if (!formData.spaceOrSupplier) {
          showError(errorBanner, 'Please select whether you are a Creative Space or Supplier');
          return;
        }
        const categoryCount = formData.spaceOrSupplier === 'space'
          ? formData.spaceCategories.length
          : formData.supplierCategories.length;
        if (categoryCount === 0) {
          showError(errorBanner, 'Please select at least one category');
          return;
        }
      } else {
        if (formData.chosenDirectories.length === 0) {
          showError(errorBanner, 'Please select at least one category');
          return;
        }
      }

      const linkErrors = validateSocialLinks();
      if (linkErrors.length > 0) {
        linkErrors.forEach(({ platform, error }) => {
          const input = container.querySelector(`#ep-${platform}`);
          const field = input.closest('.ep-link-field');
          let errorEl = field.querySelector('.ep-field-error');
          if (!errorEl) {
            errorEl = document.createElement('div');
            errorEl.className = 'ep-field-error';
            field.appendChild(errorEl);
          }
          input.classList.add('error');
          errorEl.textContent = error;
        });
        showError(errorBanner, 'Please fix the highlighted fields before saving');
        return;
      }

      saveBtn.disabled = true;
      saveBtn.textContent = 'Saving...';

      try {
        await saveProfile();
        await logActivity('profile_update');
        successBanner.textContent = 'Profile updated successfully!';
        successBanner.style.display = 'block';
        successBanner.scrollIntoView({ behavior: 'smooth', block: 'center' });
        saveBtn.textContent = 'Save Changes';
        saveBtn.disabled = false;
      } catch (error) {
        console.error('Save error:', error);

        // Show specific error messages based on error type
        let errorMessage = 'An error occurred while saving. Please try again.';

        if (error.message === 'STORAGE_QUOTA') {
          errorMessage = 'Unable to upload images - storage limit reached. Please contact support.';
        } else if (error.message === 'PROFILE_IMAGE_UPLOAD') {
          errorMessage = 'Failed to upload profile image. Please try a smaller image or try again.';
        } else if (error.message === 'FEATURE_IMAGE_UPLOAD') {
          errorMessage = 'Failed to upload feature image. Please try a smaller image or try again.';
        } else if (error.message === 'DATABASE_SAVE') {
          errorMessage = 'Failed to save profile data. Please try again.';
        }

        showError(errorBanner, errorMessage);
        saveBtn.textContent = 'Save Changes';
        saveBtn.disabled = false;
      }
    });
  }

  function setupAboutYouHandlers(container) {
    const firstNameInput = container.querySelector('#ep-first-name');
    const lastNameInput = container.querySelector('#ep-last-name');
    const bioInput = container.querySelector('#ep-bio');
    const bioCount = container.querySelector('#ep-bio-count');
    const suburbSelect = container.querySelector('#ep-suburb-select');

    firstNameInput.addEventListener('input', () => {
      formData.firstName = firstNameInput.value;
    });

    lastNameInput.addEventListener('input', () => {
      formData.lastName = lastNameInput.value;
    });

    bioInput.addEventListener('input', () => {
      formData.bio = bioInput.value;
      bioCount.textContent = bioInput.value.length;
    });

    // Suburb dropdown
    suburbSelect.addEventListener('change', () => {
      const selectedOption = suburbSelect.options[suburbSelect.selectedIndex];
      if (selectedOption.value) {
        formData.suburb = {
          id: selectedOption.value,
          name: selectedOption.text.split(',')[0].trim()
        };
      } else {
        formData.suburb = null;
      }
    });

    // Image uploads
    setupImageUploadHandlers(container);
  }

  function setupImageUploadHandlers(container) {
    const profileUpload = container.querySelector('#profile-upload');
    const featureUpload = container.querySelector('#feature-upload');

    function renderProfileState() {
      if (formData.profileImageUrl) {
        profileUpload.innerHTML = `
          <img src="${formData.profileImageUrl}" class="ep-image-preview profile" alt="Profile preview">
          <button type="button" class="ep-image-remove" data-remove="profile">&times;</button>
        `;
        profileUpload.classList.add('has-image');
      } else {
        profileUpload.innerHTML = `
          <input type="file" accept="image/*" id="profile-file-input">
          <div class="ep-image-upload-text">
            <strong>Click to upload</strong><br>
            Square image recommended
          </div>
        `;
        profileUpload.classList.remove('has-image');
        const input = profileUpload.querySelector('#profile-file-input');
        input.addEventListener('change', handleProfileFileSelect);
      }
    }

    function renderFeatureState() {
      if (formData.featureImageUrl) {
        featureUpload.innerHTML = `
          <img src="${formData.featureImageUrl}" class="ep-image-preview" alt="Feature preview">
          <button type="button" class="ep-image-remove" data-remove="feature">&times;</button>
        `;
        featureUpload.classList.add('has-image');
      } else {
        featureUpload.innerHTML = `
          <input type="file" accept="image/*" id="feature-file-input">
          <div class="ep-image-upload-text">
            <strong>Click to upload</strong><br>
            Landscape image recommended
          </div>
        `;
        featureUpload.classList.remove('has-image');
        const input = featureUpload.querySelector('#feature-file-input');
        input.addEventListener('change', handleFeatureFileSelect);
      }
    }

    function handleProfileFileSelect(e) {
      const file = e.target.files[0];
      if (file) {
        formData.profileImageFile = file;
        formData.profileImageUrl = URL.createObjectURL(file);
        renderProfileState();
      }
    }

    function handleFeatureFileSelect(e) {
      const file = e.target.files[0];
      if (file) {
        formData.featureImageFile = file;
        formData.featureImageUrl = URL.createObjectURL(file);
        renderFeatureState();
      }
    }

    // Initial file input listeners
    const profileInput = profileUpload.querySelector('#profile-file-input');
    const featureInput = featureUpload.querySelector('#feature-file-input');
    if (profileInput) profileInput.addEventListener('change', handleProfileFileSelect);
    if (featureInput) featureInput.addEventListener('change', handleFeatureFileSelect);

    // Remove button handlers
    profileUpload.addEventListener('click', (e) => {
      if (e.target.dataset.remove === 'profile') {
        e.stopPropagation();
        formData.profileImageUrl = '';
        formData.profileImageFile = null;
        renderProfileState();
      }
    });

    featureUpload.addEventListener('click', (e) => {
      if (e.target.dataset.remove === 'feature') {
        e.stopPropagation();
        formData.featureImageUrl = '';
        formData.featureImageFile = null;
        renderFeatureState();
      }
    });
  }

  function setupBusinessDetailsHandlers(container) {
    const businessNameInput = container.querySelector('#ep-business-name');
    const addressInput = container.querySelector('#ep-address');
    const displayAddressToggle = container.querySelector('#ep-display-address');
    const displayHoursToggle = container.querySelector('#ep-display-hours');

    if (businessNameInput) {
      businessNameInput.addEventListener('input', () => {
        formData.businessName = businessNameInput.value;
      });
    }

    if (addressInput) {
      addressInput.addEventListener('input', () => {
        formData.businessAddress = addressInput.value;
      });
    }

    if (displayAddressToggle) {
      displayAddressToggle.addEventListener('change', () => {
        formData.displayAddress = displayAddressToggle.checked;
      });
    }

    if (displayHoursToggle) {
      displayHoursToggle.addEventListener('change', () => {
        formData.displayOpeningHours = displayHoursToggle.checked;
      });
    }

    DAYS_OF_WEEK.forEach(day => {
      const input = container.querySelector(`#ep-hours-${day.toLowerCase()}`);
      if (input) {
        input.addEventListener('input', () => {
          formData.openingHours[day.toLowerCase()] = input.value;
        });
      }
    });
  }

  function setupCategoriesHandlers(container, isSpaceSupplier) {
    if (isSpaceSupplier) {
      const radioSpace = container.querySelector('#radio-space');
      const radioSupplier = container.querySelector('#radio-supplier');
      const categoriesContainer = container.querySelector('#space-supplier-categories');

      if (radioSpace) {
        radioSpace.addEventListener('click', () => {
          formData.spaceOrSupplier = 'space';
          formData.supplierCategories = [];
          radioSpace.classList.add('selected');
          radioSupplier.classList.remove('selected');
          categoriesContainer.innerHTML = renderSpaceCategories();
          categoriesContainer.style.display = 'block';
          setupCategoryCheckboxes(container, 'spaceCategories', 'space-count');
        });
      }

      if (radioSupplier) {
        radioSupplier.addEventListener('click', () => {
          formData.spaceOrSupplier = 'supplier';
          formData.spaceCategories = [];
          radioSupplier.classList.add('selected');
          radioSpace.classList.remove('selected');
          categoriesContainer.innerHTML = renderSupplierCategories();
          categoriesContainer.style.display = 'block';
          setupCategoryCheckboxes(container, 'supplierCategories', 'supplier-count');
        });
      }

      if (formData.spaceOrSupplier === 'space') {
        setupCategoryCheckboxes(container, 'spaceCategories', 'space-count');
      } else if (formData.spaceOrSupplier === 'supplier') {
        setupCategoryCheckboxes(container, 'supplierCategories', 'supplier-count');
      }
    } else {
      setupDirectoryCategorySelector(container);
    }
  }

  function setupDirectoryCategorySelector(container) {
    const parentBtns = container.querySelectorAll('.ep-parent-btn');
    const childContainers = container.querySelectorAll('.ep-child-categories');
    const selectedList = container.querySelector('#ep-selected-list');
    const selectedSection = container.querySelector('#ep-selected-section');

    function updateSelectedDisplay() {
      if (!selectedList || !selectedSection) return;

      selectedList.innerHTML = formData.chosenDirectories.map(id => {
        const name = getCategoryName(id);
        return `<span class="ep-selected-tag">${name}<button type="button" data-id="${id}">&times;</button></span>`;
      }).join('');

      selectedSection.style.display = formData.chosenDirectories.length ? '' : 'none';

      container.querySelectorAll('.ep-child-btn').forEach(btn => {
        const id = btn.dataset.id;
        btn.classList.toggle('selected', formData.chosenDirectories.includes(id));
      });
    }

    updateSelectedDisplay();

    parentBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const parentId = btn.dataset.parent;
        const isActive = btn.classList.contains('active');

        parentBtns.forEach(b => b.classList.remove('active'));
        childContainers.forEach(c => c.classList.remove('visible'));

        if (!isActive) {
          btn.classList.add('active');
          container.querySelector(`.ep-child-categories[data-parent="${parentId}"]`).classList.add('visible');
        }
      });
    });

    container.querySelectorAll('.ep-child-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.id;
        const index = formData.chosenDirectories.indexOf(id);

        if (index === -1) {
          formData.chosenDirectories.push(id);
        } else {
          formData.chosenDirectories.splice(index, 1);
        }

        updateSelectedDisplay();
      });
    });

    if (selectedList) {
      selectedList.addEventListener('click', (e) => {
        if (e.target.tagName === 'BUTTON') {
          const id = e.target.dataset.id;
          const index = formData.chosenDirectories.indexOf(id);
          if (index !== -1) {
            formData.chosenDirectories.splice(index, 1);
            updateSelectedDisplay();
          }
        }
      });
    }
  }

  function setupCategoryCheckboxes(container, dataKey, countId) {
    container.querySelectorAll('.ep-category-item').forEach(item => {
      item.addEventListener('click', (e) => {
        e.preventDefault();
        const id = item.dataset.id;
        if (!id) return;

        const index = formData[dataKey].indexOf(id);

        if (index === -1) {
          formData[dataKey].push(id);
          item.classList.add('selected');
        } else {
          formData[dataKey].splice(index, 1);
          item.classList.remove('selected');
        }

        const countEl = container.querySelector('#' + countId);
        if (countEl) {
          countEl.textContent = formData[dataKey].length;
        }
      });
    });
  }

  function setupLinksHandlers(container) {
    const linkInputs = ['website', 'instagram', 'facebook', 'linkedin', 'tiktok', 'youtube'];

    linkInputs.forEach(platform => {
      const input = container.querySelector(`#ep-${platform}`);
      if (!input) return;

      const field = input.closest('.ep-link-field');

      let errorEl = field.querySelector('.ep-field-error');
      if (!errorEl) {
        errorEl = document.createElement('div');
        errorEl.className = 'ep-field-error';
        errorEl.style.cssText = 'grid-column: 2;';
        field.appendChild(errorEl);
      }

      input.addEventListener('input', () => {
        formData[platform] = input.value;
        input.classList.remove('error');
        errorEl.textContent = '';
      });

      input.addEventListener('blur', () => {
        const value = input.value.trim();
        if (!value) {
          input.classList.remove('error');
          errorEl.textContent = '';
          return;
        }

        const result = normalizeUrl(value, platform);
        if (result.valid) {
          if (result.url !== value) {
            input.value = result.url;
            formData[platform] = result.url;
          }
          input.classList.remove('error');
          errorEl.textContent = '';
        } else {
          input.classList.add('error');
          errorEl.textContent = result.error;
        }
      });
    });
  }

  function setupMembershipTypeHandlers(container, errorBanner) {
    const manageBtn = container.querySelector('#ep-manage-membership-btn');
    if (!manageBtn) return; // not rendered when the member has no plan connection yet

    manageBtn.addEventListener('click', async () => {
      manageBtn.disabled = true;
      const originalText = manageBtn.textContent;
      manageBtn.textContent = 'Opening billing portal...';

      try {
        await window.$memberstackDom.launchStripeCustomerPortal();
      } catch (err) {
        console.error('Error launching Stripe customer portal:', err);
        showError(errorBanner, 'Could not open the billing portal right now. Please try again, or contact hello@mtnsmade.com.au for help changing your membership type.');
      } finally {
        manageBtn.disabled = false;
        manageBtn.textContent = originalText;
      }
    });
  }

  function showError(banner, message) {
    banner.textContent = message;
    banner.style.display = 'block';
    banner.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function renderNotLoggedIn(container) {
    container.innerHTML = `
      <div class="ep-container">
        <div class="ep-form">
          <div class="ep-error-banner" style="display: block;">
            Please log in to edit your profile.
          </div>
          <p style="text-align: center; margin-top: 20px;">
            <a href="/login" style="color: #333; font-weight: 600;">Log in</a>
          </p>
        </div>
      </div>
    `;
  }

  function renderError(container, message) {
    container.innerHTML = `
      <div class="ep-container">
        <div class="ep-form">
          <div class="ep-error-banner" style="display: block;">${message}</div>
        </div>
      </div>
    `;
  }

  // ============================================
  // INITIALIZATION
  // ============================================

  async function init() {
    const container = document.querySelector('.all-types-profile-edit') || document.querySelector('.supabase-edit-profile-container');
    if (!container) {
      console.warn('Could not find edit profile container');
      return;
    }

    const styleEl = document.createElement('style');
    styleEl.textContent = styles;
    document.head.appendChild(styleEl);

    container.innerHTML = '<div class="ep-loading">Loading your profile...</div>';

    try {
      await waitForDependencies();

      supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

      const { data: member } = await window.$memberstackDom.getCurrentMember();

      if (!member) {
        renderNotLoggedIn(container);
        return;
      }

      memberData = member;

      // Load categories and suburbs
      await loadCategories();
      await loadAllSuburbs();

      // Load member data from Supabase
      await loadMemberData(member.id);

      // Render form
      renderEditForm(container);

      // Deep-link support (e.g. /profile/edit-profile#membership-type from
      // the nav dropdown) - the target section doesn't exist in the DOM
      // until the render above completes, so the browser's native
      // scroll-to-hash on page load misses it. Do it manually once rendered.
      if (window.location.hash) {
        const target = document.querySelector(window.location.hash);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }

    } catch (error) {
      console.error('Init error:', error);
      renderError(container, 'Error loading profile. Please refresh the page.');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
