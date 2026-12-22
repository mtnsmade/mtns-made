// Member Onboarding Script - Supabase Version
// Multi-step form for completing member profile after payment
// Uses Supabase for data storage and image uploads
// Replaces Memberstack JSON, Zapier, and Uploadcare

(function() {
  console.log('Member onboarding Supabase script loaded');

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

  // ============================================
  // STATE
  // ============================================
  let supabase = null;
  let currentStep = 1;
  let totalSteps = 5;
  // True when the suburb given on the sign-up form was found, so it is not asked again
  let suburbFromSignup = false;
  let memberData = null;  // Memberstack data
  let supabaseMember = null;  // Supabase member record
  let categories = { directories: [], subDirectories: [], spaceCategories: [], supplierCategories: [] };
  let suburbs = [];
  let formData = {
    profileImageUrl: null,
    profileImageFile: null,
    featureImageUrl: null,
    featureImageFile: null,
    bio: '',
    businessName: '',
    suburb: null,  // { id, name }
    spaceOrSupplier: null,
    chosenDirectories: [],
    spaceCategories: [],
    supplierCategories: [],
    businessAddress: '',
    displayAddress: false,
    openingHours: {
      monday: '', tuesday: '', wednesday: '', thursday: '',
      friday: '', saturday: '', sunday: ''
    },
    displayOpeningHours: false,
    website: '',
    instagram: '',
    facebook: '',
    linkedin: '',
    tiktok: '',
    youtube: ''
  };
  let progressSaveTimeout = null;

  const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  // ============================================
  // STYLES
  // ============================================
  const styles = `
    .ms-container {
      font-family: inherit;
      width: 100%;
      max-width: 700px;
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
      line-height: 1.5;
    }
    .ms-progress {
      display: flex;
      justify-content: center;
      gap: 8px;
      margin-bottom: 32px;
    }
    .ms-progress-step {
      width: 40px;
      height: 4px;
      background: #e0e0e0;
      border-radius: 2px;
      transition: background 0.3s;
    }
    .ms-progress-step.active {
      background: #333;
    }
    .ms-progress-step.completed {
      background: #28a745;
    }
    .ms-form {
      background: #fff;
      border-radius: 8px;
      padding: 32px;
      border: 1px solid #e0e0e0;
    }
    @media (max-width: 600px) {
      .ms-form {
        padding: 24px 16px;
      }
    }
    .ms-step-title {
      font-size: 18px;
      font-weight: 600;
      color: #333;
      margin: 0 0 8px 0;
    }
    .ms-step-description {
      font-size: 14px;
      color: #666;
      margin: 0 0 24px 0;
      line-height: 1.5;
    }
    .ms-form-field {
      margin-bottom: 20px;
    }
    .ms-form-field label {
      display: block;
      font-size: 14px;
      font-weight: 600;
      color: #333;
      margin-bottom: 8px;
      text-align: left;
    }
    .ms-form-field label span.required {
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
    textarea.ms-form-input {
      min-height: 120px;
      resize: vertical;
    }
    .ms-image-upload {
      border: 2px dashed #ddd;
      border-radius: 8px;
      padding: 32px;
      text-align: center;
      cursor: pointer;
      transition: border-color 0.2s, background 0.2s;
      position: relative;
    }
    .ms-image-upload:hover {
      border-color: #999;
      background: #fafafa;
    }
    .ms-image-upload.has-image {
      padding: 0;
      border-style: solid;
    }
    .ms-image-upload input[type="file"] {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      opacity: 0;
      cursor: pointer;
    }
    .ms-image-upload-text {
      color: #666;
      font-size: 14px;
    }
    .ms-image-upload-text strong {
      color: #333;
    }
    .ms-image-preview {
      width: 100%;
      max-height: 200px;
      object-fit: cover;
      border-radius: 6px;
    }
    .ms-image-preview.profile {
      width: 150px;
      height: 150px;
      border-radius: 50%;
      margin: 0 auto;
      display: block;
    }
    .ms-image-remove {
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
    .ms-image-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px;
    }
    @media (max-width: 600px) {
      .ms-image-row {
        grid-template-columns: 1fr;
      }
    }
    .ms-category-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
      gap: 8px;
    }
    .ms-category-item {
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
    .ms-category-item:hover {
      background: #f5f5f5;
    }
    .ms-category-item.selected {
      background: #333;
      color: #fff;
      border-color: #333;
    }
    .ms-category-item input {
      display: none;
    }
    .ms-radio-group {
      display: flex;
      gap: 16px;
      margin-bottom: 24px;
    }
    .ms-radio-item {
      flex: 1;
      padding: 16px;
      border: 2px solid #e0e0e0;
      border-radius: 8px;
      cursor: pointer;
      text-align: center;
      transition: all 0.2s;
    }
    .ms-radio-item:hover {
      border-color: #999;
    }
    .ms-radio-item.selected {
      border-color: #333;
      background: #f5f5f5;
    }
    .ms-radio-item input {
      display: none;
    }
    .ms-radio-item-title {
      font-weight: 600;
      color: #333;
      margin-bottom: 4px;
    }
    .ms-radio-item-desc {
      font-size: 12px;
      color: #666;
    }
    .ms-hours-grid {
      display: grid;
      gap: 12px;
    }
    .ms-hours-row {
      display: grid;
      grid-template-columns: 100px 1fr;
      gap: 12px;
      align-items: center;
    }
    .ms-hours-day {
      font-size: 14px;
      font-weight: 500;
      color: #333;
    }
    .ms-hours-input {
      padding: 10px 12px;
      border: 1px solid #ddd;
      border-radius: 4px;
      font-size: 14px;
      font-family: inherit;
    }
    .ms-toggle-field {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 16px;
      background: #f8f9fa;
      border-radius: 8px;
      margin-bottom: 16px;
    }
    .ms-toggle-label {
      font-size: 14px;
      color: #333;
    }
    .ms-toggle {
      position: relative;
      width: 48px;
      height: 26px;
    }
    .ms-toggle input {
      opacity: 0;
      width: 0;
      height: 0;
    }
    .ms-toggle-slider {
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
    .ms-toggle-slider:before {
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
    .ms-toggle input:checked + .ms-toggle-slider {
      background-color: #333;
    }
    .ms-toggle input:checked + .ms-toggle-slider:before {
      transform: translateX(22px);
    }
    .ms-links-grid {
      display: grid;
      gap: 16px;
    }
    .ms-link-field {
      display: grid;
      grid-template-columns: 120px 1fr;
      gap: 12px;
      align-items: center;
    }
    .ms-link-label {
      font-size: 14px;
      font-weight: 500;
      color: #333;
    }
    .ms-btn-row {
      display: flex;
      gap: 12px;
      margin-top: 24px;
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
      flex: 1;
    }
    .ms-btn:hover {
      background: #555;
    }
    .ms-btn:disabled {
      background: #999;
      cursor: not-allowed;
    }
    .ms-btn-secondary {
      background: #fff;
      color: #333;
      border: 1px solid #333;
    }
    .ms-btn-secondary:hover {
      background: #f5f5f5;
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
    .ms-char-count {
      font-size: 12px;
      color: #666;
      text-align: right;
      margin-top: 4px;
    }
    .ms-selected-count {
      font-size: 12px;
      color: #666;
      margin-top: 8px;
    }
    .ms-parent-categories {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 16px;
    }
    .ms-parent-btn {
      padding: 8px 16px;
      border: 1px solid #333;
      border-radius: 20px;
      background: #fff;
      color: #333;
      cursor: pointer;
      font-size: 14px;
      transition: all 0.2s;
    }
    .ms-parent-btn:hover {
      background: #f5f5f5;
    }
    .ms-parent-btn.active {
      background: #333;
      color: #fff;
    }
    .ms-child-categories {
      display: none;
      flex-wrap: wrap;
      gap: 8px;
      padding: 16px;
      background: #f9f9f9;
      border-radius: 8px;
      margin-bottom: 16px;
    }
    .ms-child-categories.visible {
      display: flex;
    }
    .ms-child-btn {
      padding: 6px 14px;
      border: 1px solid #ddd;
      border-radius: 16px;
      background: #fff;
      color: #333;
      cursor: pointer;
      font-size: 13px;
      transition: all 0.2s;
    }
    .ms-child-btn:hover {
      border-color: #999;
    }
    .ms-child-btn.selected {
      border-color: #007bff;
      color: #007bff;
    }
    .ms-selected-categories {
      margin-top: 16px;
      padding: 12px;
      background: #f0f0f0;
      border-radius: 8px;
    }
    .ms-selected-categories h5 {
      margin: 0 0 8px 0;
      font-size: 12px;
      font-weight: 600;
      color: #666;
      text-transform: uppercase;
    }
    .ms-selected-list {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .ms-selected-tag {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      background: #333;
      color: #fff;
      border-radius: 12px;
      font-size: 12px;
    }
    .ms-selected-tag button {
      background: none;
      border: none;
      color: #fff;
      cursor: pointer;
      padding: 0;
      font-size: 14px;
      line-height: 1;
    }
    .ms-suburb-search {
      position: relative;
    }
    .ms-suburb-dropdown {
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
    .ms-suburb-dropdown.visible {
      display: block;
    }
    .ms-suburb-option {
      padding: 10px 14px;
      cursor: pointer;
      font-size: 14px;
    }
    .ms-suburb-option:hover {
      background: #f5f5f5;
    }
    .ms-field-error {
      color: #dc3545;
      font-size: 12px;
      margin-top: 4px;
    }
    .ms-slug-status {
      display: none;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      margin-top: 6px;
      padding: 6px 10px;
      border-radius: 4px;
    }
    .ms-slug-status.available {
      display: flex;
      background: #d4edda;
      color: #155724;
    }
    .ms-slug-status.taken {
      display: flex;
      background: #f8d7da;
      color: #721c24;
    }
    .ms-slug-status.checking {
      display: flex;
      background: #fff3cd;
      color: #856404;
    }
    .ms-slug-status.invalid {
      display: flex;
      background: #f8d7da;
      color: #721c24;
    }
    .ms-slug-preview {
      font-size: 11px;
      color: #666;
      margin-top: 4px;
    }
    /* Loading animation styles */
    .ms-loading-screen {
      text-align: center;
      padding: 60px 32px;
    }
    .ms-loading-spinner {
      width: 48px;
      height: 48px;
      border: 3px solid #e0e0e0;
      border-top-color: #333;
      border-radius: 50%;
      animation: ms-spin 0.8s linear infinite;
      margin: 0 auto 24px;
    }
    @keyframes ms-spin {
      to { transform: rotate(360deg); }
    }
    .ms-loading-steps {
      max-width: 300px;
      margin: 0 auto;
      text-align: left;
    }
    .ms-loading-step {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 0;
      color: #999;
      font-size: 14px;
      transition: all 0.3s ease;
    }
    .ms-loading-step.active {
      color: #333;
    }
    .ms-loading-step.complete {
      color: #28a745;
    }
    .ms-loading-step-icon {
      width: 24px;
      height: 24px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 12px;
      flex-shrink: 0;
      background: #e0e0e0;
      color: #999;
      transition: all 0.3s ease;
    }
    .ms-loading-step.active .ms-loading-step-icon {
      background: #333;
      color: #fff;
    }
    .ms-loading-step.complete .ms-loading-step-icon {
      background: #28a745;
      color: #fff;
    }
    .ms-success-screen {
      text-align: center;
      padding: 60px 32px;
      animation: ms-fade-in 0.5s ease;
    }
    @keyframes ms-fade-in {
      from { opacity: 0; transform: translateY(10px); }
      to { opacity: 1; transform: translateY(0); }
    }
    .ms-success-icon {
      width: 80px;
      height: 80px;
      background: #28a745;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 24px;
      font-size: 40px;
      color: #fff;
    }
    .ms-success-title {
      font-size: 28px;
      font-weight: 600;
      color: #333;
      margin: 0 0 8px 0;
    }
    .ms-success-subtitle {
      color: #666;
      font-size: 16px;
      margin: 0 0 32px 0;
    }
    .ms-success-buttons {
      display: flex;
      gap: 16px;
      justify-content: center;
      flex-wrap: wrap;
    }
    .ms-success-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 14px 28px;
      border-radius: 4px;
      font-size: 16px;
      font-weight: 600;
      text-decoration: none;
      transition: all 0.2s;
      min-width: 200px;
    }
    .ms-success-btn-primary {
      background: #333;
      color: #fff;
      border: 2px solid #333;
    }
    .ms-success-btn-primary:hover {
      background: #555;
      border-color: #555;
    }
    .ms-success-btn-secondary {
      background: #fff;
      color: #333;
      border: 2px solid #333;
    }
    .ms-success-btn-secondary:hover {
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
          reject(new Error('Dependencies not loaded (Memberstack or Supabase)'));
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

  // Generate slug from text
  function generateSlug(text) {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .replace(/-+/g, '-');
  }

  // Check if a slug is available (not already used by another member)
  async function checkSlugAvailable(slug, currentMemberId = null) {
    if (!slug || slug.length < 3) {
      return { available: false, error: 'Slug must be at least 3 characters' };
    }

    try {
      let query = supabase
        .from('members')
        .select('id, slug')
        .eq('slug', slug);

      // Exclude current member when editing
      if (currentMemberId) {
        query = query.neq('id', currentMemberId);
      }

      const { data, error } = await query;

      if (error) {
        console.error('Error checking slug:', error);
        return { available: true }; // Assume available on error
      }

      return {
        available: !data || data.length === 0,
        error: data && data.length > 0 ? 'This name is already taken' : null
      };
    } catch (error) {
      console.error('Error checking slug:', error);
      return { available: true }; // Assume available on error
    }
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
      return { valid: false, error: 'Please enter a full website URL (e.g., https://example.com)' };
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

  // ============================================
  // SUPABASE OPERATIONS
  // ============================================

  async function loadCategories() {
    try {
      // Load directories
      const { data: directories, error: dirError } = await supabase
        .from('directories')
        .select('id, name, slug')
        .order('display_order');

      if (dirError) throw dirError;

      // Load sub-directories
      const { data: subDirectories, error: subError } = await supabase
        .from('sub_directories')
        .select('id, name, slug, directory_id')
        .order('name');

      if (subError) throw subError;

      // Load space categories
      const { data: spaceCategories, error: spaceError } = await supabase
        .from('creative_space_categories')
        .select('id, name, slug')
        .order('name');

      if (spaceError) throw spaceError;

      // Load supplier categories
      const { data: supplierCategories, error: supplierError } = await supabase
        .from('supplier_categories')
        .select('id, name, slug')
        .order('name');

      if (supplierError) throw supplierError;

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
        .select('id, name, webflow_id')
        .order('name');

      if (error) throw error;

      suburbs = data || [];
      return suburbs;
    } catch (error) {
      console.error('Error loading suburbs:', error);
      return [];
    }
  }

  async function getOrCreateMember(memberstackId) {
    // Fetches the member's own row, creating it server-side if missing
    const { data: ensured, error: ensureError } = await selfQuery('ensure');
    if (ensured) return ensured;
    console.error('getOrCreateMember failed:', ensureError);
    return null;
  }

  async function getMembershipTypeId(membershipSlug) {
    if (!membershipSlug) return null;

    try {
      const { data, error } = await supabase
        .from('membership_types')
        .select('id')
        .eq('slug', membershipSlug)
        .single();

      if (error || !data) {
        console.warn('Membership type not found for slug:', membershipSlug);
        return null;
      }

      return data.id;
    } catch (error) {
      console.error('Error looking up membership type:', error);
      return null;
    }
  }

  // Generate a unique slug, appending -2, -3, etc. if needed
  async function generateUniqueSlug(baseSlug, currentMemberstackId) {
    if (!baseSlug) return null;

    let slug = baseSlug;
    let suffix = 1;

    while (true) {
      const { data, error } = await selfQuery('slug-check', { slug });

      if (error) {
        console.error('Error checking slug:', error);
        return slug; // Return as-is, let the save handle any conflict
      }

      // Slug is available (no member has it) or belongs to current member
      if (data?.available) {
        return slug;
      }

      // Slug taken by another member, try with suffix
      suffix++;
      slug = `${baseSlug}-${suffix}`;
      console.log(`Slug conflict, trying: ${slug}`);
    }
  }

  // Compress image to fit under Webflow's 4MB limit
  const MAX_FILE_SIZE = 3 * 1024 * 1024; // hard ceiling (Webflow's limit is 4MB)
  const SKIP_BELOW = 400 * 1024; // already web-sized: upload as is
  const MAX_DIMENSION = 1600; // long edge in pixels; keeps page weight down

  async function compressImage(file) {
    // Skip if already under size limit
    if (file.size <= SKIP_BELOW) {
      console.log(`Image ${file.name} is ${(file.size / 1024 / 1024).toFixed(2)}MB - no compression needed`);
      return file;
    }

    console.log(`Compressing image ${file.name} from ${(file.size / 1024 / 1024).toFixed(2)}MB...`);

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

              console.log(`Compressed to ${(blob.size / 1024 / 1024).toFixed(2)}MB at quality ${quality}`);

              if (blob.size >= file.size && file.size <= MAX_FILE_SIZE) {

                resolve({ file, compressed: false, originalSize, finalSize: originalSize });

                return;

              }

              if (blob.size <= MAX_FILE_SIZE || quality <= 0.3) {
                const compressedFile = new File([blob], file.name, {
                  type: 'image/jpeg',
                  lastModified: Date.now(),
                });
                resolve(compressedFile);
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
      const compressedFile = await compressImage(file);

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

  // Save progress to Supabase (partial save during onboarding)
  async function saveProgress(step) {
    if (!memberData?.id || !supabase) return;

    try {
      const memberstackId = memberData.id;

      // Build partial update data based on what's been filled
      const progressData = {
        onboarding_step: step,
        onboarding_started_at: new Date().toISOString()
      };

      // Save images if uploaded (step 1)
      if (formData.profileImageFile) {
        const profileUrl = await uploadImage(formData.profileImageFile, memberstackId, 'profile');
        progressData.profile_image_url = profileUrl;
        formData.profileImageUrl = profileUrl;
        formData.profileImageFile = null; // Clear file after upload
      } else if (formData.profileImageUrl) {
        progressData.profile_image_url = formData.profileImageUrl;
      }

      if (formData.featureImageFile) {
        const featureUrl = await uploadImage(formData.featureImageFile, memberstackId, 'feature');
        progressData.header_image_url = featureUrl;
        formData.featureImageUrl = featureUrl;
        formData.featureImageFile = null; // Clear file after upload
      } else if (formData.featureImageUrl) {
        progressData.header_image_url = formData.featureImageUrl;
      }

      // Save bio and business name (step 2)
      if (formData.bio) progressData.bio = formData.bio;
      if (formData.businessName) progressData.business_name = formData.businessName;

      // Save location (step 4)
      if (formData.suburb?.id) progressData.suburb_id = formData.suburb.id;

      // Save business details (step 5)
      if (formData.businessAddress) progressData.business_address = formData.businessAddress;
      progressData.show_address = formData.displayAddress;
      progressData.show_opening_hours = formData.displayOpeningHours;
      if (formData.openingHours.monday) progressData.opening_monday = formData.openingHours.monday;
      if (formData.openingHours.tuesday) progressData.opening_tuesday = formData.openingHours.tuesday;
      if (formData.openingHours.wednesday) progressData.opening_wednesday = formData.openingHours.wednesday;
      if (formData.openingHours.thursday) progressData.opening_thursday = formData.openingHours.thursday;
      if (formData.openingHours.friday) progressData.opening_friday = formData.openingHours.friday;
      if (formData.openingHours.saturday) progressData.opening_saturday = formData.openingHours.saturday;
      if (formData.openingHours.sunday) progressData.opening_sunday = formData.openingHours.sunday;

      // Save social links
      if (formData.website) progressData.website = formData.website;
      if (formData.instagram) progressData.instagram = formData.instagram;
      if (formData.facebook) progressData.facebook = formData.facebook;
      if (formData.linkedin) progressData.linkedin = formData.linkedin;
      if (formData.tiktok) progressData.tiktok = formData.tiktok;
      if (formData.youtube) progressData.youtube = formData.youtube;

      const { error } = await selfQuery('save', { fields: progressData });

      if (error) {
        console.warn('Error saving progress:', error);
      } else {
        console.log(`Progress saved at step ${step}`);
      }
    } catch (error) {
      console.warn('Error saving progress:', error);
      // Don't throw - progress save failure shouldn't block the user
    }
  }

  // Load saved progress from Supabase
  async function loadSavedProgress() {
    if (!memberData?.id || !supabase) return null;

    try {
      const { data: member, error } = await selfQuery('get');

      if (error || !member) return null;

      // If they have progress, restore it
      if (member.onboarding_step && member.onboarding_step > 0) {
        console.log('Restoring progress from step', member.onboarding_step);

        // Restore formData from saved member data
        if (member.profile_image_url) formData.profileImageUrl = member.profile_image_url;
        if (member.header_image_url) formData.featureImageUrl = member.header_image_url;
        if (member.bio) formData.bio = member.bio;
        if (member.business_name) formData.businessName = member.business_name;
        if (member.suburb_id) {
          const suburb = suburbs.find(s => s.id === member.suburb_id);
          if (suburb) formData.suburb = { id: suburb.id, name: suburb.name };
        }
        if (member.business_address) formData.businessAddress = member.business_address;
        formData.displayAddress = member.show_address || false;
        formData.displayOpeningHours = member.show_opening_hours || false;
        formData.openingHours = {
          monday: member.opening_monday || '',
          tuesday: member.opening_tuesday || '',
          wednesday: member.opening_wednesday || '',
          thursday: member.opening_thursday || '',
          friday: member.opening_friday || '',
          saturday: member.opening_saturday || '',
          sunday: member.opening_sunday || ''
        };
        if (member.website) formData.website = member.website;
        if (member.instagram) formData.instagram = member.instagram;
        if (member.facebook) formData.facebook = member.facebook;
        if (member.linkedin) formData.linkedin = member.linkedin;
        if (member.tiktok) formData.tiktok = member.tiktok;
        if (member.youtube) formData.youtube = member.youtube;

        // Restore space/supplier selection
        if (member.is_creative_space) formData.spaceOrSupplier = 'space';
        else if (member.is_supplier) formData.spaceOrSupplier = 'supplier';

        // Load saved categories
        const memberId = member.id;
        const { data: subDirs } = await supabase
          .from('member_sub_directories')
          .select('sub_directory_id')
          .eq('member_id', memberId);
        if (subDirs) formData.chosenDirectories = subDirs.map(d => d.sub_directory_id);

        const { data: spaceCats } = await supabase
          .from('member_space_categories')
          .select('space_category_id')
          .eq('member_id', memberId);
        if (spaceCats) formData.spaceCategories = spaceCats.map(c => c.space_category_id);

        const { data: supplierCats } = await supabase
          .from('member_supplier_categories')
          .select('supplier_category_id')
          .eq('member_id', memberId);
        if (supplierCats) formData.supplierCategories = supplierCats.map(c => c.supplier_category_id);

        return member.onboarding_step;
      }

      return null;
    } catch (error) {
      console.warn('Error loading saved progress:', error);
      return null;
    }
  }

  async function saveOnboardingData() {
    const memberstackId = memberData.id;

    try {
      // Upload images if we have files
      let profileImageUrl = formData.profileImageUrl;
      let featureImageUrl = formData.featureImageUrl;

      if (formData.profileImageFile) {
        profileImageUrl = await uploadImage(formData.profileImageFile, memberstackId, 'profile');
      }

      if (formData.featureImageFile) {
        featureImageUrl = await uploadImage(formData.featureImageFile, memberstackId, 'feature');
      }

      // Look up membership type from Memberstack plan (needed for slug generation)
      const membershipType = memberData?.customFields?.['membership-type'];
      const membershipTypeId = await getMembershipTypeId(membershipType);
      console.log('Membership type:', membershipType, '-> ID:', membershipTypeId);

      // Generate slug based on membership type:
      // - Business types (small-business, large-business, not-for-profit, partner, spaces-suppliers): use business name
      // - Individual types (emerging, professional): use first name + last name
      const businessMembershipTypes = ['small-business', 'large-business', 'not-for-profit', 'partner', 'spaces-suppliers'];
      const membershipSlug = membershipType?.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || '';
      const useBusinessName = businessMembershipTypes.includes(membershipSlug) && formData.businessName;

      const personalName = `${memberData.customFields?.['first-name'] || ''} ${memberData.customFields?.['last-name'] || ''}`.trim();
      const displayName = useBusinessName ? formData.businessName : (personalName || formData.businessName || 'member');
      const baseSlug = displayName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const slug = await generateUniqueSlug(baseSlug, memberstackId);
      console.log('Slug generation:', { membershipType, useBusinessName, displayName, slug });

      // Check if profile meets completion criteria
      const hasProfileImage = !!profileImageUrl;
      const hasFeatureImage = !!featureImageUrl;
      const hasBio = formData.bio && formData.bio.length >= 50;
      const hasCategories = formData.chosenDirectories.length > 0 ||
                           formData.spaceCategories.length > 0 ||
                           formData.supplierCategories.length > 0;
      const hasLocation = !!formData.suburb?.id;

      const isProfileComplete = hasProfileImage && hasFeatureImage && hasBio && hasCategories && hasLocation;

      // Stamp once, the first time the profile becomes complete - a
      // permanent "date they first completed onboarding" milestone, not a
      // live mirror of the profile_complete boolean. Onboarding is normally
      // a one-time flow so this is usually null going in, but check the
      // existing value defensively rather than assume - re-stamping on
      // every save would break project-reminder's "complete for 7+ days"
      // targeting, which relies on this being a real, stable date.
      const { data: existingCompletion } = await selfQuery('get');
      const profileCompletedAt = existingCompletion?.profile_completed_at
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

      // Build the update data for Supabase
      const updateData = {
        membership_type_id: membershipTypeId,
        profile_image_url: profileImageUrl,
        header_image_url: featureImageUrl,
        bio: formData.bio,
        slug: slug,
        name: displayName,
        business_name: formData.businessName || null,
        suburb_id: formData.suburb?.id || null,
        business_address: formData.businessAddress || null,
        show_address: formData.displayAddress,
        show_opening_hours: formData.displayOpeningHours,
        // Opening hours
        opening_monday: formData.openingHours.monday || null,
        opening_tuesday: formData.openingHours.tuesday || null,
        opening_wednesday: formData.openingHours.wednesday || null,
        opening_thursday: formData.openingHours.thursday || null,
        opening_friday: formData.openingHours.friday || null,
        opening_saturday: formData.openingHours.saturday || null,
        opening_sunday: formData.openingHours.sunday || null,
        // Links
        website: formData.website || null,
        instagram: formData.instagram || null,
        facebook: formData.facebook || null,
        linkedin: formData.linkedin || null,
        tiktok: formData.tiktok || null,
        youtube: formData.youtube || null,
        // Space/Supplier flags
        is_creative_space: formData.spaceOrSupplier === 'space',
        is_supplier: formData.spaceOrSupplier === 'supplier',
        // Only mark complete if all requirements met
        profile_complete: isProfileComplete,
        profile_completed_at: profileCompletedAt
      };

      // Update or insert the member
      // Email, membership type and completion date are set server-side
      const { data: updatedMember, error: updateError } = await selfQuery('save', {
        fields: {
          first_name: memberData.customFields?.['first-name'] || null,
          last_name: memberData.customFields?.['last-name'] || null,
          ...updateData
        }
      });

      if (updateError) throw updateError;

      // Save category selections to junction tables
      const memberId = updatedMember.id;

      // Replace this member's category links (checked server-side)
      const { error: catError } = await selfQuery('categories-save', {
        sub_directory_ids: formData.chosenDirectories,
        space_category_ids: formData.spaceCategories,
        supplier_category_ids: formData.supplierCategories
      });
      if (catError) throw new Error(catError.message || 'Could not save categories');

      // Also update Memberstack to mark onboarding complete
      await window.$memberstackDom.updateMember({
        customFields: {
          'onboarding-complete': 'true'
        }
      });

      console.log('Onboarding data saved to Supabase successfully');

      // Trigger sync to Webflow
      await syncToWebflow(memberId);

      console.log('Onboarding data synced to Webflow successfully');
      return updatedMember;

    } catch (error) {
      console.error('Error saving onboarding data:', error);
      throw error;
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
  // RENDER FUNCTIONS
  // ============================================

  // Step 4 (location) is only needed when there is something left to ask:
  // business types add an address and hours, everyone else only a suburb.
  // Step numbers stay 1 to 5 in the saved progress; only the display changes.
  function skipsLocationStep() {
    return suburbFromSignup && !isBusinessType(memberData?.customFields?.['membership-type']);
  }

  function displayStep(step) {
    return step === 5 && skipsLocationStep() ? 4 : step;
  }

  function renderProgress(container) {
    totalSteps = skipsLocationStep() ? 4 : 5;
    const shownStep = displayStep(currentStep);

    let html = '<div class="ms-progress">';
    for (let i = 1; i <= totalSteps; i++) {
      let className = 'ms-progress-step';
      if (i < shownStep) className += ' completed';
      if (i === shownStep) className += ' active';
      html += `<div class="${className}"></div>`;
    }
    html += '</div>';
    return html;
  }

  function renderStep1(container) {
    container.innerHTML = `
      <div class="ms-container">
        <div class="ms-header">
          <h2>COMPLETE YOUR PROFILE</h2>
          <p>Let's set up your public profile. This should only take a few minutes.</p>
        </div>
        ${renderProgress(container)}
        <div class="ms-form">
          <div class="ms-error-banner" id="ms-error-banner" style="display: none;"></div>

          <h3 class="ms-step-title">Step 1: Profile Images</h3>
          <p class="ms-step-description">Upload images that will appear on your public profile.</p>

          <div class="ms-image-row">
            <div class="ms-form-field">
              <label>Profile Image <span class="required">*</span></label>
              <div class="ms-image-upload" id="profile-upload">
                <input type="file" accept="image/*" id="profile-file-input">
                <div class="ms-image-upload-text" id="profile-upload-text">
                  <strong>Click to upload</strong><br>
                  Square image recommended
                </div>
              </div>
              <div class="ms-hint">This will be your profile photo</div>
            </div>

            <div class="ms-form-field">
              <label>Feature Image <span class="required">*</span></label>
              <div class="ms-image-upload" id="feature-upload">
                <input type="file" accept="image/*" id="feature-file-input">
                <div class="ms-image-upload-text" id="feature-upload-text">
                  <strong>Click to upload</strong><br>
                  Landscape image recommended
                </div>
              </div>
              <div class="ms-hint">This appears as the header on your profile page</div>
            </div>
          </div>

          <div class="ms-btn-row">
            <button type="button" class="ms-btn" id="ms-next-btn">Next</button>
          </div>
        </div>
      </div>
    `;

    setupStep1Handlers(container);
  }

  function setupStep1Handlers(container) {
    const profileUpload = container.querySelector('#profile-upload');
    const featureUpload = container.querySelector('#feature-upload');
    const profileInput = container.querySelector('#profile-file-input');
    const featureInput = container.querySelector('#feature-file-input');
    const nextBtn = container.querySelector('#ms-next-btn');
    const errorBanner = container.querySelector('#ms-error-banner');

    function renderProfileState() {
      if (formData.profileImageUrl) {
        profileUpload.innerHTML = `
          <img src="${formData.profileImageUrl}" class="ms-image-preview profile" alt="Profile preview">
          <button type="button" class="ms-image-remove" data-remove="profile">&times;</button>
        `;
        profileUpload.classList.add('has-image');
      } else {
        profileUpload.innerHTML = `
          <input type="file" accept="image/*" id="profile-file-input">
          <div class="ms-image-upload-text">
            <strong>Click to upload</strong><br>
            Square image recommended
          </div>
        `;
        profileUpload.classList.remove('has-image');
        // Re-attach file input handler
        const newInput = profileUpload.querySelector('#profile-file-input');
        newInput.addEventListener('change', handleProfileFileSelect);
      }
    }

    function renderFeatureState() {
      if (formData.featureImageUrl) {
        featureUpload.innerHTML = `
          <img src="${formData.featureImageUrl}" class="ms-image-preview" alt="Feature preview">
          <button type="button" class="ms-image-remove" data-remove="feature">&times;</button>
        `;
        featureUpload.classList.add('has-image');
      } else {
        featureUpload.innerHTML = `
          <input type="file" accept="image/*" id="feature-file-input">
          <div class="ms-image-upload-text">
            <strong>Click to upload</strong><br>
            Landscape image recommended
          </div>
        `;
        featureUpload.classList.remove('has-image');
        const newInput = featureUpload.querySelector('#feature-file-input');
        newInput.addEventListener('change', handleFeatureFileSelect);
      }
    }

    async function handleProfileFileSelect(e) {
      const file = e.target.files[0];
      if (file) {
        formData.profileImageFile = file;
        formData.profileImageUrl = URL.createObjectURL(file);
        renderProfileState();
        errorBanner.style.display = 'none';
        // Auto-save: upload image immediately and save progress
        try {
          const uploadedUrl = await uploadImage(file, memberData.id, 'profile');
          formData.profileImageUrl = uploadedUrl;
          formData.profileImageFile = null; // Clear file after upload
          renderProfileState();
          await saveProgress(1); // Mark step 1 as started
          console.log('Profile image auto-saved');
        } catch (err) {
          console.error('Auto-save profile image failed:', err);
          // Keep the blob URL for preview, will retry on Next click
        }
      }
    }

    async function handleFeatureFileSelect(e) {
      const file = e.target.files[0];
      if (file) {
        formData.featureImageFile = file;
        formData.featureImageUrl = URL.createObjectURL(file);
        renderFeatureState();
        errorBanner.style.display = 'none';
        // Auto-save: upload image immediately and save progress
        try {
          const uploadedUrl = await uploadImage(file, memberData.id, 'feature');
          formData.featureImageUrl = uploadedUrl;
          formData.featureImageFile = null; // Clear file after upload
          renderFeatureState();
          await saveProgress(1); // Mark step 1 as started
          console.log('Feature image auto-saved');
        } catch (err) {
          console.error('Auto-save feature image failed:', err);
          // Keep the blob URL for preview, will retry on Next click
        }
      }
    }

    profileInput.addEventListener('change', handleProfileFileSelect);
    featureInput.addEventListener('change', handleFeatureFileSelect);

    // Handle remove button clicks
    profileUpload.addEventListener('click', (e) => {
      if (e.target.dataset.remove === 'profile') {
        e.stopPropagation();
        formData.profileImageUrl = null;
        formData.profileImageFile = null;
        renderProfileState();
      }
    });

    featureUpload.addEventListener('click', (e) => {
      if (e.target.dataset.remove === 'feature') {
        e.stopPropagation();
        formData.featureImageUrl = null;
        formData.featureImageFile = null;
        renderFeatureState();
      }
    });

    // Restore previews if coming back from later step
    renderProfileState();
    renderFeatureState();

    nextBtn.addEventListener('click', async () => {
      if (!formData.profileImageUrl) {
        showError(errorBanner, 'Please upload a profile image');
        return;
      }
      if (!formData.featureImageUrl) {
        showError(errorBanner, 'Please upload a feature image');
        return;
      }
      currentStep = 2;
      await saveProgress(currentStep); // Auto-save progress
      renderCurrentStep(container);
    });
  }

  function renderStep2(container) {
    const membershipType = memberData?.customFields?.['membership-type'];
    const showBusinessName = isBusinessType(membershipType);

    container.innerHTML = `
      <div class="ms-container">
        <div class="ms-header">
          <h2>COMPLETE YOUR PROFILE</h2>
          <p>Tell us about yourself${showBusinessName ? ' and your business' : ''}.</p>
        </div>
        ${renderProgress(container)}
        <div class="ms-form">
          <div class="ms-error-banner" id="ms-error-banner" style="display: none;"></div>

          <h3 class="ms-step-title">Step 2: About You</h3>
          <p class="ms-step-description">This information will be displayed on your public profile.</p>

          ${showBusinessName ? `
            <div class="ms-form-field">
              <label>Business / Trading Name <span class="required">*</span></label>
              <input type="text" class="ms-form-input" id="ms-business-name" value="${formData.businessName}" placeholder="Enter your business or trading name">
              <div class="ms-slug-preview" id="ms-slug-preview"></div>
              <div class="ms-slug-status" id="ms-slug-status">
                <span class="ms-slug-icon"></span>
                <span class="ms-slug-message"></span>
              </div>
            </div>
          ` : ''}

          <div class="ms-form-field">
            <label>Bio <span class="required">*</span></label>
            <textarea class="ms-form-input" id="ms-bio" maxlength="2000" placeholder="Tell us about your creative practice, skills, and what you offer...">${formData.bio}</textarea>
            <div class="ms-char-count"><span id="ms-bio-count">${formData.bio.length}</span> / 2000 characters (minimum 50)</div>
          </div>

          <div class="ms-btn-row">
            <button type="button" class="ms-btn ms-btn-secondary" id="ms-back-btn">Back</button>
            <button type="button" class="ms-btn" id="ms-next-btn">Next</button>
          </div>
        </div>
      </div>
    `;

    setupStep2Handlers(container, showBusinessName);
  }

  function setupStep2Handlers(container, showBusinessName) {
    const bioInput = container.querySelector('#ms-bio');
    const bioCount = container.querySelector('#ms-bio-count');
    const businessNameInput = showBusinessName ? container.querySelector('#ms-business-name') : null;
    const slugPreview = showBusinessName ? container.querySelector('#ms-slug-preview') : null;
    const slugStatus = showBusinessName ? container.querySelector('#ms-slug-status') : null;
    const backBtn = container.querySelector('#ms-back-btn');
    const nextBtn = container.querySelector('#ms-next-btn');
    const errorBanner = container.querySelector('#ms-error-banner');

    let slugCheckTimeout = null;
    let isSlugAvailable = true;

    bioInput.addEventListener('input', () => {
      formData.bio = bioInput.value;
      bioCount.textContent = bioInput.value.length;
    });

    if (businessNameInput && slugStatus) {
      const updateSlugStatus = (status, message) => {
        slugStatus.className = 'ms-slug-status ' + status;
        const iconEl = slugStatus.querySelector('.ms-slug-icon');
        const msgEl = slugStatus.querySelector('.ms-slug-message');

        if (status === 'available') {
          iconEl.textContent = '✓';
          msgEl.textContent = message || 'This name is available';
          isSlugAvailable = true;
        } else if (status === 'taken') {
          iconEl.textContent = '✗';
          msgEl.textContent = message || 'This name is already taken';
          isSlugAvailable = false;
        } else if (status === 'checking') {
          iconEl.textContent = '...';
          msgEl.textContent = 'Checking availability...';
        } else if (status === 'invalid') {
          iconEl.textContent = '!';
          msgEl.textContent = message || 'Name must be at least 4 characters';
          isSlugAvailable = false;
        } else {
          slugStatus.className = 'ms-slug-status';
          isSlugAvailable = true;
        }
      };

      const checkBusinessName = async (name) => {
        const slug = generateSlug(name);

        if (slugPreview) {
          slugPreview.textContent = slug ? `Your URL: mtnsmade.com.au/members/${slug}` : '';
        }

        if (name.trim().length < 4) {
          if (name.trim().length > 0) {
            updateSlugStatus('invalid', 'Name must be at least 4 characters');
          } else {
            updateSlugStatus('');
          }
          return;
        }

        updateSlugStatus('checking');

        const result = await checkSlugAvailable(slug, supabaseMember?.id);

        if (result.available) {
          updateSlugStatus('available');
        } else {
          updateSlugStatus('taken', result.error);
        }
      };

      businessNameInput.addEventListener('input', () => {
        formData.businessName = businessNameInput.value;

        // Debounce the slug check
        if (slugCheckTimeout) {
          clearTimeout(slugCheckTimeout);
        }
        slugCheckTimeout = setTimeout(() => {
          checkBusinessName(businessNameInput.value);
        }, 500);
      });

      // Check on initial load if value exists
      if (formData.businessName) {
        checkBusinessName(formData.businessName);
      }
    }

    backBtn.addEventListener('click', () => {
      currentStep = 1;
      renderCurrentStep(container);
    });

    nextBtn.addEventListener('click', async () => {
      if (showBusinessName && !formData.businessName.trim()) {
        showError(errorBanner, 'Please enter your business name');
        return;
      }
      if (showBusinessName && !isSlugAvailable) {
        showError(errorBanner, 'This business name is already taken. Please choose a different name.');
        return;
      }
      if (!formData.bio.trim()) {
        showError(errorBanner, 'Please enter a bio');
        return;
      }
      if (formData.bio.trim().length < 50) {
        showError(errorBanner, 'Please enter at least 50 characters for your bio');
        return;
      }
      currentStep = 3;
      await saveProgress(currentStep); // Auto-save progress
      renderCurrentStep(container);
    });
  }

  function renderStep3(container) {
    const membershipType = memberData?.customFields?.['membership-type'];
    const isSpaceSupplier = isSpacesSuppliers(membershipType);

    container.innerHTML = `
      <div class="ms-container">
        <div class="ms-header">
          <h2>COMPLETE YOUR PROFILE</h2>
          <p>Select the categories that best describe your work.</p>
        </div>
        ${renderProgress(container)}
        <div class="ms-form">
          <div class="ms-error-banner" id="ms-error-banner" style="display: none;"></div>

          <h3 class="ms-step-title">Step 3: Categories</h3>
          <p class="ms-step-description">Choose categories so people can find you in the directory. Select at least one.</p>

          <div id="categories-container">
            ${isSpaceSupplier ? renderSpaceSupplierSelector() : renderDirectoriesSelector()}
          </div>

          <div class="ms-btn-row">
            <button type="button" class="ms-btn ms-btn-secondary" id="ms-back-btn">Back</button>
            <button type="button" class="ms-btn" id="ms-next-btn">Next</button>
          </div>
        </div>
      </div>
    `;

    setupStep3Handlers(container, isSpaceSupplier);
  }

  function renderSpaceSupplierSelector() {
    return `
      <div class="ms-form-field">
        <label>What type of listing are you? <span class="required">*</span></label>
        <div class="ms-radio-group">
          <label class="ms-radio-item ${formData.spaceOrSupplier === 'space' ? 'selected' : ''}" id="radio-space">
            <input type="radio" name="space-supplier" value="space" ${formData.spaceOrSupplier === 'space' ? 'checked' : ''}>
            <div class="ms-radio-item-title">Creative Space</div>
            <div class="ms-radio-item-desc">Studios, venues, galleries, etc.</div>
          </label>
          <label class="ms-radio-item ${formData.spaceOrSupplier === 'supplier' ? 'selected' : ''}" id="radio-supplier">
            <input type="radio" name="space-supplier" value="supplier" ${formData.spaceOrSupplier === 'supplier' ? 'checked' : ''}>
            <div class="ms-radio-item-title">Supplier</div>
            <div class="ms-radio-item-desc">Materials, services, equipment, etc.</div>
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
    let html = '<div class="ms-category-section"><div class="ms-category-header" style="font-weight:600;margin-bottom:12px;">Select Space Categories</div><div class="ms-category-grid">';
    categories.spaceCategories.forEach(cat => {
      const selected = formData.spaceCategories.includes(cat.id);
      html += `
        <label class="ms-category-item ${selected ? 'selected' : ''}" data-id="${cat.id}">
          <input type="checkbox" value="${cat.id}" ${selected ? 'checked' : ''}>
          ${cat.name}
        </label>
      `;
    });
    html += '</div><div class="ms-selected-count"><span id="space-count">' + formData.spaceCategories.length + '</span> selected</div></div>';
    return html;
  }

  function renderSupplierCategories() {
    let html = '<div class="ms-category-section"><div class="ms-category-header" style="font-weight:600;margin-bottom:12px;">Select Supplier Categories</div><div class="ms-category-grid">';
    categories.supplierCategories.forEach(cat => {
      const selected = formData.supplierCategories.includes(cat.id);
      html += `
        <label class="ms-category-item ${selected ? 'selected' : ''}" data-id="${cat.id}">
          <input type="checkbox" value="${cat.id}" ${selected ? 'checked' : ''}>
          ${cat.name}
        </label>
      `;
    });
    html += '</div><div class="ms-selected-count"><span id="supplier-count">' + formData.supplierCategories.length + '</span> selected</div></div>';
    return html;
  }

  function getCategoryName(id) {
    const dir = categories.subDirectories.find(d => d.id === id);
    return dir ? dir.name : id;
  }

  function renderDirectoriesSelector() {
    let html = '<div class="ms-category-selector">';

    // Parent category buttons
    html += '<div class="ms-parent-categories">';
    categories.directories.forEach(parent => {
      html += `<button type="button" class="ms-parent-btn" data-parent="${parent.id}">${parent.name}</button>`;
    });
    html += '</div>';

    // Child category containers
    categories.directories.forEach(parent => {
      const subDirs = categories.subDirectories.filter(d => d.directory_id === parent.id);
      html += `<div class="ms-child-categories" data-parent="${parent.id}">`;
      subDirs.forEach(dir => {
        const isSelected = formData.chosenDirectories.includes(dir.id);
        html += `<button type="button" class="ms-child-btn ${isSelected ? 'selected' : ''}" data-id="${dir.id}">${dir.name}</button>`;
      });
      html += '</div>';
    });

    // Selected categories display
    html += `
      <div class="ms-selected-categories" id="ms-selected-section" style="${formData.chosenDirectories.length ? '' : 'display: none;'}">
        <h5>Selected Categories</h5>
        <div class="ms-selected-list" id="ms-selected-list"></div>
      </div>
    </div>`;

    return html;
  }

  function setupStep3Handlers(container, isSpaceSupplier) {
    const backBtn = container.querySelector('#ms-back-btn');
    const nextBtn = container.querySelector('#ms-next-btn');
    const errorBanner = container.querySelector('#ms-error-banner');

    backBtn.addEventListener('click', () => {
      currentStep = 2;
      renderCurrentStep(container);
    });

    if (isSpaceSupplier) {
      const radioSpace = container.querySelector('#radio-space');
      const radioSupplier = container.querySelector('#radio-supplier');
      const categoriesContainer = container.querySelector('#space-supplier-categories');

      radioSpace.addEventListener('click', () => {
        formData.spaceOrSupplier = 'space';
        formData.supplierCategories = [];
        radioSpace.classList.add('selected');
        radioSupplier.classList.remove('selected');
        categoriesContainer.innerHTML = renderSpaceCategories();
        categoriesContainer.style.display = 'block';
        setupCategoryCheckboxes(container, 'spaceCategories', 'space-count');
      });

      radioSupplier.addEventListener('click', () => {
        formData.spaceOrSupplier = 'supplier';
        formData.spaceCategories = [];
        radioSupplier.classList.add('selected');
        radioSpace.classList.remove('selected');
        categoriesContainer.innerHTML = renderSupplierCategories();
        categoriesContainer.style.display = 'block';
        setupCategoryCheckboxes(container, 'supplierCategories', 'supplier-count');
      });

      if (formData.spaceOrSupplier === 'space') {
        setupCategoryCheckboxes(container, 'spaceCategories', 'space-count');
      } else if (formData.spaceOrSupplier === 'supplier') {
        setupCategoryCheckboxes(container, 'supplierCategories', 'supplier-count');
      }

      nextBtn.addEventListener('click', async () => {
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
        currentStep = skipsLocationStep() ? 5 : 4;
        await saveProgress(currentStep); // Auto-save progress
        renderCurrentStep(container);
      });

    } else {
      // Button-based category selector handlers
      setupDirectoryCategorySelector(container);

      nextBtn.addEventListener('click', async () => {
        if (formData.chosenDirectories.length === 0) {
          showError(errorBanner, 'Please select at least one category');
          return;
        }
        currentStep = skipsLocationStep() ? 5 : 4;
        await saveProgress(currentStep); // Auto-save progress
        renderCurrentStep(container);
      });
    }
  }

  function setupDirectoryCategorySelector(container) {
    const parentBtns = container.querySelectorAll('.ms-parent-btn');
    const childContainers = container.querySelectorAll('.ms-child-categories');
    const selectedList = container.querySelector('#ms-selected-list');
    const selectedSection = container.querySelector('#ms-selected-section');

    function updateSelectedDisplay() {
      if (!selectedList || !selectedSection) return;

      selectedList.innerHTML = formData.chosenDirectories.map(id => {
        const name = getCategoryName(id);
        return `<span class="ms-selected-tag">${name}<button type="button" data-id="${id}">&times;</button></span>`;
      }).join('');

      selectedSection.style.display = formData.chosenDirectories.length ? '' : 'none';

      container.querySelectorAll('.ms-child-btn').forEach(btn => {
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
          container.querySelector(`.ms-child-categories[data-parent="${parentId}"]`).classList.add('visible');
        }
      });
    });

    container.querySelectorAll('.ms-child-btn').forEach(btn => {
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
    container.querySelectorAll('.ms-category-item').forEach(item => {
      item.addEventListener('click', (e) => {
        e.preventDefault();
        const id = item.dataset.id;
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

        if (dataKey === 'chosenDirectories') {
          updateAccordionCounts(container);
        }
      });
    });
  }

  function updateAccordionCounts(container) {
    container.querySelectorAll('.ms-accordion').forEach(accordion => {
      const parentId = accordion.dataset.parent;
      const subDirs = categories.subDirectories.filter(d => d.directory_id === parentId);
      const selectedCount = subDirs.filter(d => formData.chosenDirectories.includes(d.id)).length;
      const countSpan = accordion.querySelector('.ms-accordion-count');
      countSpan.textContent = selectedCount > 0 ? `(${selectedCount} selected)` : '';
    });
  }

  function renderStep4(container) {
    const membershipType = memberData?.customFields?.['membership-type'];
    const showBusinessFields = isBusinessType(membershipType);
    const stepTitle = showBusinessFields
      ? (suburbFromSignup ? 'Step 4: Address & Hours' : 'Step 4: Location & Hours')
      : 'Step 4: Location';
    const stepDesc = showBusinessFields
      ? (suburbFromSignup ? 'Optionally add your address and opening hours.' : 'Select your suburb and optionally add address details.')
      : 'Select your suburb so members can find you in the directory.';

    container.innerHTML = `
      <div class="ms-container">
        <div class="ms-header">
          <h2>COMPLETE YOUR PROFILE</h2>
          <p>${showBusinessFields ? 'Add your business location and hours.' : 'Add your location.'}</p>
        </div>
        ${renderProgress(container)}
        <div class="ms-form">
          <div class="ms-error-banner" id="ms-error-banner" style="display: none;"></div>

          <h3 class="ms-step-title">${stepTitle}</h3>
          <p class="ms-step-description">${stepDesc}</p>

          ${suburbFromSignup ? '' : `
          <div class="ms-form-field">
            <label>Suburb <span class="required">*</span></label>
            <select class="ms-form-input" id="ms-suburb-select">
              <option value="">Select your suburb...</option>
              ${suburbs.filter(s => !EXCLUDED_SUBURB_NAMES.includes(s.name) || formData.suburb?.id === s.id).map(s => `<option value="${s.id}" ${formData.suburb?.id === s.id ? 'selected' : ''}>${s.name}</option>`).join('')}
            </select>
            <div class="ms-hint">This helps members find you in the directory</div>
          </div>
          `}

          ${showBusinessFields ? `
          <div class="ms-form-field">
            <label>Business Address</label>
            <input type="text" class="ms-form-input" id="ms-address" value="${formData.businessAddress}" placeholder="Enter your business address (optional)">
            <div class="ms-hint">This is where customers can find you</div>
          </div>

          <div class="ms-toggle-field">
            <span class="ms-toggle-label">Display address publicly on my profile</span>
            <label class="ms-toggle">
              <input type="checkbox" id="ms-display-address" ${formData.displayAddress ? 'checked' : ''}>
              <span class="ms-toggle-slider"></span>
            </label>
          </div>

          <div class="ms-form-field">
            <label>Opening Hours</label>
            <div class="ms-hours-grid">
              ${DAYS_OF_WEEK.map(day => `
                <div class="ms-hours-row">
                  <span class="ms-hours-day">${day}</span>
                  <input type="text" class="ms-hours-input" id="ms-hours-${day.toLowerCase()}"
                    value="${formData.openingHours[day.toLowerCase()]}"
                    placeholder="e.g., 9am - 5pm or Closed">
                </div>
              `).join('')}
            </div>
          </div>

          <div class="ms-toggle-field">
            <span class="ms-toggle-label">Display opening hours publicly on my profile</span>
            <label class="ms-toggle">
              <input type="checkbox" id="ms-display-hours" ${formData.displayOpeningHours ? 'checked' : ''}>
              <span class="ms-toggle-slider"></span>
            </label>
          </div>
          ` : ''}

          <div class="ms-btn-row">
            <button type="button" class="ms-btn ms-btn-secondary" id="ms-back-btn">Back</button>
            <button type="button" class="ms-btn" id="ms-next-btn">Next</button>
          </div>
        </div>
      </div>
    `;

    setupStep4Handlers(container);
  }

  function setupStep4Handlers(container) {
    const suburbSelect = container.querySelector('#ms-suburb-select');
    const addressInput = container.querySelector('#ms-address');
    const displayAddressToggle = container.querySelector('#ms-display-address');
    const displayHoursToggle = container.querySelector('#ms-display-hours');
    const backBtn = container.querySelector('#ms-back-btn');
    const nextBtn = container.querySelector('#ms-next-btn');
    const errorBanner = container.querySelector('#ms-error-banner');

    // Not shown when the suburb came from the sign-up form
    if (suburbSelect) suburbSelect.addEventListener('change', () => {
      const selectedOption = suburbSelect.options[suburbSelect.selectedIndex];
      if (selectedOption.value) {
        formData.suburb = {
          id: selectedOption.value,
          name: selectedOption.text
        };
      } else {
        formData.suburb = null;
      }
    });

    // Business-specific fields (only present for business membership types)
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
      const input = container.querySelector(`#ms-hours-${day.toLowerCase()}`);
      if (input) {
        input.addEventListener('input', () => {
          formData.openingHours[day.toLowerCase()] = input.value;
        });
      }
    });

    backBtn.addEventListener('click', () => {
      currentStep = 3;
      renderCurrentStep(container);
    });

    nextBtn.addEventListener('click', async () => {
      // Validate suburb selection
      if (!formData.suburb) {
        showError(errorBanner, 'Please select your suburb');
        return;
      }
      currentStep = 5;
      await saveProgress(currentStep); // Auto-save progress
      renderCurrentStep(container);
    });
  }

  function renderStep5(container) {
    const stepNumber = displayStep(5);

    container.innerHTML = `
      <div class="ms-container">
        <div class="ms-header">
          <h2>COMPLETE YOUR PROFILE</h2>
          <p>Almost done! Add your online presence.</p>
        </div>
        ${renderProgress(container)}
        <div class="ms-form">
          <div class="ms-error-banner" id="ms-error-banner" style="display: none;"></div>

          <h3 class="ms-step-title">Step ${stepNumber}: Links</h3>
          <p class="ms-step-description">Add your website and social media links. All fields are optional.</p>

          <div class="ms-links-grid">
            <div class="ms-link-field">
              <span class="ms-link-label">Website</span>
              <input type="url" class="ms-form-input" id="ms-website" value="${formData.website}" placeholder="https://yourwebsite.com">
            </div>
            <div class="ms-link-field">
              <span class="ms-link-label">Instagram</span>
              <input type="url" class="ms-form-input" id="ms-instagram" value="${formData.instagram}" placeholder="https://instagram.com/username">
            </div>
            <div class="ms-link-field">
              <span class="ms-link-label">Facebook</span>
              <input type="url" class="ms-form-input" id="ms-facebook" value="${formData.facebook}" placeholder="https://facebook.com/page">
            </div>
            <div class="ms-link-field">
              <span class="ms-link-label">LinkedIn</span>
              <input type="url" class="ms-form-input" id="ms-linkedin" value="${formData.linkedin}" placeholder="https://linkedin.com/in/username">
            </div>
            <div class="ms-link-field">
              <span class="ms-link-label">TikTok</span>
              <input type="url" class="ms-form-input" id="ms-tiktok" value="${formData.tiktok}" placeholder="https://tiktok.com/@username">
            </div>
            <div class="ms-link-field">
              <span class="ms-link-label">YouTube</span>
              <input type="url" class="ms-form-input" id="ms-youtube" value="${formData.youtube}" placeholder="https://youtube.com/channel">
            </div>
          </div>

          <div class="ms-btn-row">
            <button type="button" class="ms-btn ms-btn-secondary" id="ms-back-btn">Back</button>
            <button type="button" class="ms-btn" id="ms-submit-btn">Complete Profile</button>
          </div>
        </div>
      </div>
    `;

    setupStep5Handlers(container);
  }

  function setupStep5Handlers(container) {
    const backBtn = container.querySelector('#ms-back-btn');
    const submitBtn = container.querySelector('#ms-submit-btn');
    const errorBanner = container.querySelector('#ms-error-banner');

    const linkInputs = ['website', 'instagram', 'facebook', 'linkedin', 'tiktok', 'youtube'];
    linkInputs.forEach(platform => {
      const input = container.querySelector(`#ms-${platform}`);
      const field = input.closest('.ms-link-field');

      let errorEl = field.querySelector('.ms-field-error');
      if (!errorEl) {
        errorEl = document.createElement('div');
        errorEl.className = 'ms-field-error';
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

    backBtn.addEventListener('click', () => {
      currentStep = skipsLocationStep() ? 3 : 4;
      renderCurrentStep(container);
    });

    submitBtn.addEventListener('click', async () => {
      const errors = validateSocialLinks();
      if (errors.length > 0) {
        errors.forEach(({ platform, error }) => {
          const input = container.querySelector(`#ms-${platform}`);
          const field = input.closest('.ms-link-field');
          const errorEl = field.querySelector('.ms-field-error');
          input.classList.add('error');
          if (errorEl) errorEl.textContent = error;
        });
        showError(errorBanner, 'Please fix the highlighted fields before continuing');
        return;
      }

      linkInputs.forEach(platform => {
        const input = container.querySelector(`#ms-${platform}`);
        if (formData[platform]) {
          input.value = formData[platform];
        }
      });

      submitBtn.disabled = true;
      submitBtn.textContent = 'Saving...';

      try {
        await saveOnboardingData();
        renderSuccess(container);
      } catch (error) {
        console.error('Submit error:', error);
        submitBtn.disabled = false;
        submitBtn.textContent = 'Complete Profile';
        showError(errorBanner, 'An error occurred. Please try again.');
      }
    });
  }

  function renderSuccess(container) {
    // Generate the member profile URL from slug
    const displayName = formData.businessName || `${memberData.customFields?.['first-name'] || ''} ${memberData.customFields?.['last-name'] || ''}`.trim();
    const slug = displayName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const profileUrl = `/members/${slug}`;

    // Define the loading steps with varied durations (ms) to feel more realistic
    // Total: 800 + 1200 + 900 + 700 = 3600ms + delays = ~4 seconds
    const loadingSteps = [
      { text: 'Creating your profile page', icon: '1', duration: 800 },
      { text: 'Uploading profile images', icon: '2', duration: 1200 },
      { text: 'Setting up your categories', icon: '3', duration: 900 },
      { text: 'Finalizing your listing', icon: '4', duration: 700 }
    ];

    // Render loading screen
    container.innerHTML = `
      <div class="ms-container">
        <div class="ms-form ms-loading-screen">
          <div class="ms-loading-spinner"></div>
          <h2 style="margin: 0 0 24px 0; color: #333;">Setting Up Your Profile</h2>
          <div class="ms-loading-steps">
            ${loadingSteps.map((step, i) => `
              <div class="ms-loading-step" data-step="${i}">
                <span class="ms-loading-step-icon">${step.icon}</span>
                <span>${step.text}</span>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;

    // Animate through the steps with varied timing
    const steps = container.querySelectorAll('.ms-loading-step');
    let currentStepIndex = 0;

    function animateStep() {
      if (currentStepIndex > 0 && steps[currentStepIndex - 1]) {
        steps[currentStepIndex - 1].classList.remove('active');
        steps[currentStepIndex - 1].classList.add('complete');
        const prevIcon = steps[currentStepIndex - 1].querySelector('.ms-loading-step-icon');
        if (prevIcon) prevIcon.textContent = '✓';
      }

      if (currentStepIndex < steps.length) {
        steps[currentStepIndex].classList.add('active');
        const currentDuration = loadingSteps[currentStepIndex].duration;
        currentStepIndex++;
        setTimeout(animateStep, currentDuration);
      } else {
        // All steps complete, show success screen after a brief pause
        setTimeout(() => {
          renderFinalSuccess(container, profileUrl);
        }, 500);
      }
    }

    // Start animation after a brief initial delay
    setTimeout(animateStep, 300);
  }

  function renderFinalSuccess(container, profileUrl) {
    container.innerHTML = `
      <div class="ms-container">
        <div class="ms-form ms-success-screen">
          <div class="ms-success-icon">✓</div>
          <h2 class="ms-success-title">Profile Complete!</h2>
          <p class="ms-success-subtitle">Your MTNS MADE profile is now live and ready to be discovered.</p>
          <div class="ms-success-buttons">
            <a href="${profileUrl}" class="ms-success-btn ms-success-btn-primary">View my MTNS MADE Profile</a>
            <a href="/profile/start" class="ms-success-btn ms-success-btn-secondary">Go to my Dashboard</a>
          </div>
        </div>
      </div>
    `;
  }

  function renderCurrentStep(container) {
    switch (currentStep) {
      case 1: renderStep1(container); break;
      case 2: renderStep2(container); break;
      case 3: renderStep3(container); break;
      case 4: renderStep4(container); break;
      case 5: renderStep5(container); break;
    }
  }

  function showError(banner, message) {
    banner.textContent = message;
    banner.style.display = 'block';
    banner.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function renderNotLoggedIn(container) {
    container.innerHTML = `
      <div class="ms-container">
        <div class="ms-form">
          <div class="ms-error-banner" style="display: block;">
            Please log in to complete your profile.
          </div>
          <p style="text-align: center; margin-top: 20px;">
            <a href="/login" style="color: #333; font-weight: 600;">Log in</a>
          </p>
        </div>
      </div>
    `;
  }

  function renderAlreadyCompleted(container) {
    container.innerHTML = `
      <div class="ms-container">
        <div class="ms-form" style="text-align: center; padding: 48px 32px;">
          <div style="font-size: 48px; margin-bottom: 16px;">&#10003;</div>
          <h2 style="margin: 0 0 8px 0;">Profile Already Complete</h2>
          <p style="color: #666; margin-bottom: 24px;">You've already completed your profile setup.</p>
          <a href="/profile/start" class="ms-btn" style="display: inline-block; text-decoration: none;">Go to Dashboard</a>
        </div>
      </div>
    `;
  }

  function renderError(container, message) {
    container.innerHTML = `
      <div class="ms-container">
        <div class="ms-form">
          <div class="ms-error-banner" style="display: block;">${message}</div>
        </div>
      </div>
    `;
  }

  // ============================================
  // INITIALIZATION
  // ============================================

  async function init() {
    // Look for either container class
    const container = document.querySelector('.onboarding-form') || document.querySelector('.supabase-onboarding-container');
    if (!container) {
      console.warn('Could not find onboarding container (.onboarding-form or .supabase-onboarding-container)');
      return;
    }

    // Add styles
    const styleEl = document.createElement('style');
    styleEl.textContent = styles;
    document.head.appendChild(styleEl);

    // Show loading
    container.innerHTML = '<div class="ms-loading">Loading...</div>';

    try {
      await waitForDependencies();

      // Initialize Supabase
      supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

      const { data: member } = await window.$memberstackDom.getCurrentMember();

      if (!member) {
        renderNotLoggedIn(container);
        return;
      }

      memberData = member;

      const existingOrNew = await getOrCreateMember(memberData.id);
      if (!existingOrNew) {
        renderError(container, 'Unable to load your profile. Please refresh or contact support.');
        return;
      }

      // Check if already completed
      // (Memberstack returns this as true or 'true')
      if (String(member.customFields?.['onboarding-complete']) === 'true') {
        renderAlreadyCompleted(container);
        return;
      }

      // Load categories and suburbs from Supabase
      await loadCategories();
      await loadAllSuburbs();

      // Use the suburb from the sign-up form. Memberstack only keeps its name
      // (it has no suburb-id field), so match on the name.
      const signupSuburbName = member.customFields?.['suburb']?.trim();
      const signupSuburb = signupSuburbName && suburbs.find(s => s.name === signupSuburbName);
      if (signupSuburb) {
        formData.suburb = { id: signupSuburb.id, name: signupSuburb.name };
        suburbFromSignup = true;
      } else if (signupSuburbName) {
        console.warn('Suburb from sign-up not found, asking again:', signupSuburbName);
      }

      // Check for saved progress and resume from where they left off
      const savedStep = await loadSavedProgress();
      if (savedStep && savedStep > 1) {
        currentStep = savedStep === 4 && skipsLocationStep() ? 5 : savedStep;
        console.log('Resuming onboarding from step', currentStep);
      }

      // Start/resume onboarding
      renderCurrentStep(container);

    } catch (error) {
      console.error('Init error:', error);
      renderError(container, 'Error loading onboarding. Please refresh the page.');
    }
  }

  // Run on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
