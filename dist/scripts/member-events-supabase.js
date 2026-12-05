(function(){console.log("Member events Supabase script loaded");const z="https://epszwomtxkpjegbjbixr.supabase.co",D="sb_publishable_567NLTP3qU8_ONMFs44eow_WoNrIlCH";async function w(e,r){const t=window.$memberstackDom,n=(t&&typeof t.getMemberCookie=="function"?await t.getMemberCookie():"")||"",o=await fetch(`${z}/functions/v1/${e}`,{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${D}`,apikey:D,"X-Member-Token":n},body:JSON.stringify(r)}),i=await o.json().catch(()=>({}));if(!o.ok||i.success===!1){const c=new Error(i.error||`${e} failed`);throw c.status=o.status,c}return i}async function B(e,r,t){const n=await w("member-upload",{action:"sign",bucket:e,path:r}),{error:o}=await L.storage.from(e).uploadToSignedUrl(n.path,n.token,t,{cacheControl:"3600",contentType:t.type||void 0});if(o)throw o;return n.publicUrl}const O=90;let L=null,E=null,g=[],$=[];const m={DRAFT:"draft",PENDING_REVIEW:"pending_review",PUBLISHED:"published",REJECTED:"rejected"},H=`
    .me-container {
      font-family: inherit;
      width: 100%;
    }
    .me-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 24px;
      flex-wrap: wrap;
      gap: 12px;
    }
    .me-header h2 {
      margin: 0;
      font-size: 24px;
      color: #333;
    }
    .me-btn {
      background: #333;
      color: #fff;
      border: none;
      padding: 12px 24px;
      border-radius: 4px;
      cursor: pointer;
      font-size: 14px;
      transition: background 0.2s;
    }
    .me-btn:hover {
      background: #555;
    }
    .me-btn:disabled {
      background: #999;
      cursor: not-allowed;
    }
    .me-btn-secondary {
      background: #fff;
      color: #333;
      border: 1px solid #ddd;
    }
    .me-btn-secondary:hover {
      background: #f5f5f5;
    }
    .me-btn-danger {
      background: #dc3545;
    }
    .me-btn-danger:hover {
      background: #c82333;
    }
    .me-btn-success {
      background: #28a745;
    }
    .me-btn-success:hover {
      background: #218838;
    }
    .me-btn-small {
      padding: 8px 16px;
      font-size: 13px;
    }
    .me-loading {
      text-align: center;
      padding: 60px 20px;
      color: #666;
    }
    .me-empty {
      text-align: center;
      padding: 60px 20px;
      background: #f9f9f9;
      border-radius: 8px;
      border: 2px dashed #ddd;
    }
    .me-empty p {
      margin: 0 0 20px 0;
      color: #666;
      font-size: 16px;
    }

    /* Event Cards */
    .me-events-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
      gap: 20px;
    }
    .me-event-card {
      border: 1px solid #e0e0e0;
      border-radius: 8px;
      background: #fff;
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }
    .me-event-image {
      width: 100%;
      aspect-ratio: 16/9;
      background: #f0f0f0;
      position: relative;
      overflow: hidden;
    }
    .me-event-image img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .me-event-image .me-no-image {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      height: 100%;
      color: #999;
      font-size: 14px;
    }
    .me-event-status {
      position: absolute;
      top: 12px;
      right: 12px;
      padding: 4px 10px;
      border-radius: 12px;
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
    }
    .me-status-draft {
      background: #6c757d;
      color: #fff;
    }
    .me-status-pending_review {
      background: #ffc107;
      color: #333;
    }
    .me-status-published {
      background: #28a745;
      color: #fff;
    }
    .me-status-rejected {
      background: #dc3545;
      color: #fff;
    }
    .me-event-body {
      padding: 20px;
      flex: 1;
      display: flex;
      flex-direction: column;
    }
    .me-event-title {
      margin: 0 0 8px 0;
      font-size: 18px;
      font-weight: 600;
      color: #333;
    }
    .me-event-date {
      font-size: 14px;
      color: #007bff;
      margin-bottom: 8px;
    }
    .me-event-location {
      font-size: 13px;
      color: #666;
      margin-bottom: 12px;
    }
    .me-event-description {
      font-size: 14px;
      color: #666;
      line-height: 1.5;
      flex: 1;
      overflow: hidden;
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
    }
    .me-event-actions {
      display: flex;
      gap: 10px;
      padding: 16px 20px;
      border-top: 1px solid #e0e0e0;
      background: #fafafa;
    }
    .me-event-actions .me-btn {
      flex: 1;
    }

    /* Modal */
    .me-modal-overlay {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0,0,0,0.5);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 10000;
      padding: 20px;
    }
    .me-modal {
      background: #fff;
      border-radius: 8px;
      width: 100%;
      max-width: 700px;
      max-height: 90vh;
      overflow-y: auto;
    }
    .me-modal-header {
      padding: 20px 24px;
      border-bottom: 1px solid #e0e0e0;
      position: sticky;
      top: 0;
      background: #fff;
      z-index: 1;
    }
    .me-modal-header h3 {
      margin: 0;
      font-size: 20px;
      color: #333;
    }
    .me-modal-body {
      padding: 24px;
    }
    .me-modal-footer {
      padding: 20px 24px;
      border-top: 1px solid #e0e0e0;
      display: flex;
      gap: 12px;
      justify-content: flex-end;
      position: sticky;
      bottom: 0;
      background: #fff;
    }

    /* Form Fields */
    .me-form-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px;
    }
    @media (max-width: 600px) {
      .me-form-row {
        grid-template-columns: 1fr;
      }
    }
    .me-form-field {
      margin-bottom: 20px;
    }
    .me-form-field.full-width {
      grid-column: 1 / -1;
    }
    .me-form-field label {
      display: block;
      font-size: 14px;
      font-weight: 600;
      color: #333;
      margin-bottom: 8px;
    }
    .me-form-field label span {
      color: #dc3545;
    }
    .me-form-field .me-hint {
      font-size: 12px;
      color: #666;
      margin-top: 4px;
    }
    .me-form-input {
      width: 100%;
      padding: 12px 14px;
      border: 1px solid #ddd;
      border-radius: 4px;
      font-size: 14px;
      font-family: inherit;
      box-sizing: border-box;
      transition: border-color 0.2s;
    }
    .me-form-input:focus {
      outline: none;
      border-color: #333;
    }
    .me-form-input.error {
      border-color: #dc3545;
    }
    .me-form-input.valid {
      border-color: #28a745;
    }
    textarea.me-form-input {
      min-height: 120px;
      resize: vertical;
    }
    select.me-form-input {
      appearance: none;
      background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%23333' d='M6 8L1 3h10z'/%3E%3C/svg%3E");
      background-repeat: no-repeat;
      background-position: right 12px center;
      padding-right: 36px;
    }
    .me-error-msg {
      font-size: 12px;
      color: #dc3545;
      margin-top: 4px;
      display: none;
    }
    .me-error-msg.visible {
      display: block;
    }

    /* Image Upload */
    .me-image-upload {
      width: 100%;
      aspect-ratio: 16/9;
      border: 2px dashed #ddd;
      border-radius: 8px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: all 0.2s;
      background: #fafafa;
      position: relative;
      overflow: hidden;
    }
    .me-image-upload:hover {
      border-color: #333;
      background: #f5f5f5;
    }
    .me-image-upload.has-image {
      border-style: solid;
      border-color: #ddd;
    }
    .me-image-upload img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      position: absolute;
      top: 0;
      left: 0;
    }
    .me-image-upload .me-upload-placeholder {
      text-align: center;
      color: #999;
      font-size: 14px;
      padding: 20px;
    }
    .me-image-upload .me-upload-placeholder span {
      display: block;
      font-size: 32px;
      margin-bottom: 8px;
    }
    .me-image-upload .me-remove-image {
      position: absolute;
      top: 8px;
      right: 8px;
      background: rgba(220, 53, 69, 0.9);
      color: #fff;
      border: none;
      border-radius: 50%;
      width: 32px;
      height: 32px;
      cursor: pointer;
      font-size: 18px;
      line-height: 1;
      display: none;
    }
    .me-image-upload.has-image .me-remove-image {
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .me-image-upload.has-image .me-upload-placeholder {
      display: none;
    }
    .me-image-upload input[type="file"] {
      display: none;
    }

    /* Info box */
    .me-info-box {
      padding: 16px;
      background: #e8f4fc;
      border-radius: 8px;
      margin-bottom: 24px;
      border-left: 4px solid #007bff;
    }
    .me-info-box p {
      margin: 0;
      font-size: 14px;
      color: #333;
      line-height: 1.5;
    }
    .me-info-box.warning {
      background: #fff3cd;
      border-left-color: #ffc107;
    }

    /* Progress overlay */
    .me-progress-overlay {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(255,255,255,0.95);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      z-index: 10001;
    }
    .me-progress-container {
      text-align: center;
      max-width: 400px;
      padding: 40px;
    }
    .me-progress-spinner {
      width: 48px;
      height: 48px;
      border: 4px solid #e0e0e0;
      border-top-color: #333;
      border-radius: 50%;
      animation: me-spin 1s linear infinite;
      margin: 0 auto 20px;
    }
    @keyframes me-spin {
      to { transform: rotate(360deg); }
    }
    .me-progress-status {
      font-size: 16px;
      color: #333;
      margin-bottom: 8px;
    }
    .me-progress-detail {
      font-size: 14px;
      color: #666;
    }

    /* Responsive */
    @media (max-width: 480px) {
      .me-header {
        flex-direction: column;
        align-items: stretch;
      }
      .me-header h2 {
        text-align: center;
      }
      .me-events-grid {
        grid-template-columns: 1fr;
      }
      .me-event-actions {
        flex-direction: column;
      }
      .me-modal-footer {
        flex-direction: column;
      }
      .me-modal-footer .me-btn {
        width: 100%;
      }
    }
  `;function V(e){return e?new Date(e).toLocaleDateString("en-AU",{weekday:"short",day:"numeric",month:"short",year:"numeric"}):""}function M(e){return e?new Date(e).toISOString().slice(0,10):""}function Y(e){if(!e)return null;const r=new Date(e),t=new Date;return t.setDate(t.getDate()+O),(r>t?t:r).toISOString()}function W(e){return e.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").substring(0,100)}async function J(e){return W(e)}function X(e){if(!e||e.trim()==="")return"";let r=e.trim();/^https?:\/\//i.test(r)||(r="https://"+r);try{return new URL(r),r}catch{return""}}function q(e){if(!e||e.trim()==="")return!0;const r=e.trim();if(!/^https?:\/\//i.test(r))return!1;try{const t=new URL(r);return!(!t.hostname||!t.hostname.includes("."))}catch{return!1}}function G(e){return{[m.DRAFT]:"Draft",[m.PENDING_REVIEW]:"Pending Review",[m.PUBLISHED]:"Published",[m.REJECTED]:"Not Approved"}[e]||e||"Draft"}function R(e){return e.is_archived===!0?m.REJECTED:e.is_draft===!1?m.PUBLISHED:e.is_draft===!0?m.PENDING_REVIEW:m.DRAFT}function I(e,r=""){let t=document.querySelector(".me-progress-overlay");return t||(t=document.createElement("div"),t.className="me-progress-overlay",t.innerHTML=`
        <div class="me-progress-container">
          <div class="me-progress-spinner"></div>
          <div class="me-progress-status"></div>
          <div class="me-progress-detail"></div>
        </div>
      `,document.body.appendChild(t)),t.querySelector(".me-progress-status").textContent=e,t.querySelector(".me-progress-detail").textContent=r,t.style.display="flex",t}function T(){const e=document.querySelector(".me-progress-overlay");e&&(e.style.display="none")}async function K(){const{data:e,error:r}=await L.from("suburbs").select("id, webflow_id, name, slug").order("name");return r?(console.error("Error loading suburbs:",r),[]):e||[]}async function Z(){try{return(await w("manage-event",{action:"member-list"})).events||[]}catch(e){throw console.error("Error loading events:",e),e}}async function Q(e,r){try{return(await w("manage-event",{action:"member-save",fields:e,submitForReview:!!r})).event}catch(t){throw console.error("Error creating event:",t),t}}async function ee(e,r,t){try{return(await w("manage-event",{action:"member-save",id:e,fields:r,submitForReview:!!t})).event}catch(n){throw console.error("Error updating event:",n),n}}async function te(e){try{await w("manage-event",{action:"member-delete",id:e})}catch(r){throw console.error("Error deleting event:",r),r}}const U=3*1024*1024,S=2e3;async function re(e){const r=(e.size/1024/1024).toFixed(1);return e.size<=U?(console.log(`Image ${e.name} is ${r}MB - no compression needed`),e):(console.log(`Compressing image ${e.name} from ${r}MB...`),new Promise((t,n)=>{const o=new Image,i=document.createElement("canvas"),c=i.getContext("2d");o.onload=()=>{let{width:l,height:d}=o;if(l>S||d>S){const s=Math.min(S/l,S/d);l=Math.round(l*s),d=Math.round(d*s)}i.width=l,i.height=d,c.drawImage(o,0,0,l,d);const a=s=>{i.toBlob(v=>{if(!v){n(new Error("Failed to compress image"));return}const u=(v.size/1024/1024).toFixed(1);if(console.log(`Compressed to ${u}MB at quality ${s}`),v.size<=U||s<=.3){const h=new File([v],e.name,{type:"image/jpeg",lastModified:Date.now()});t(h)}else a(s-.1)},"image/jpeg",s)};a(.8)},o.onerror=()=>n(new Error("Failed to load image for compression")),o.src=URL.createObjectURL(e)}))}async function ne(e){const r=await re(e),t=r.type==="image/jpeg"?"jpg":e.name.split(".").pop();return await B("event-images",`${Date.now()}.${t}`,r)}async function oe(){return new Promise(e=>{if(window.$memberstackDom)e();else{const r=setInterval(()=>{window.$memberstackDom&&(clearInterval(r),e())},100)}})}async function N(){const e=document.querySelector(".member-event-submission");if(!e){console.warn("Could not find .member-event-submission container");return}if(typeof window.supabase>"u"){console.error("Supabase library not loaded"),e.innerHTML='<div class="me-loading">Error: Supabase library not loaded. Please refresh the page.</div>';return}L=window.supabase.createClient(z,D);const r=document.createElement("style");r.textContent=H,document.head.appendChild(r);const t=document.createElement("div");t.className="me-container",t.innerHTML='<div class="me-loading">Loading your events...</div>',e.appendChild(t);try{await oe();const{data:n}=await window.$memberstackDom.getCurrentMember();if(!n){t.innerHTML='<div class="me-loading">Please log in to submit events.</div>';return}E=n,console.log("Current member:",E.id);const[o,i]=await Promise.all([K(),Z()]);$=o,g=i,console.log("Loaded suburbs:",$.length),console.log("Loaded events:",g.length),C(t)}catch(n){console.error("Error initializing member events:",n),t.innerHTML='<div class="me-loading">Error loading events. Please refresh the page.</div>'}}function C(e){if(g.length===0){e.innerHTML=`
        <div class="me-empty">
          <p>You haven't submitted any events yet</p>
          <button class="me-btn" id="me-add-first">Submit an Event</button>
        </div>
      `,e.querySelector("#me-add-first").addEventListener("click",()=>P(null,e));return}let r=`
      <div class="me-header">
        <h2>My Events</h2>
        <button class="me-btn" id="me-add-event">Submit New Event</button>
      </div>
      <div class="me-events-grid">
    `;g.forEach(t=>{r+=ae(t)}),r+="</div>",e.innerHTML=r,e.querySelector("#me-add-event").addEventListener("click",()=>P(null,e)),e.querySelectorAll(".me-event-card").forEach(t=>{const n=t.dataset.eventId,o=g.find(i=>i.id===n);o&&ie(t,o,e)})}function ae(e){const r=R(e),t=`me-status-${r}`;let n=e.date_start?V(e.date_start):"Date not set";return e.time_display&&(n+=` | ${e.time_display}`),`
      <div class="me-event-card" data-event-id="${e.id}">
        <div class="me-event-image">
          ${e.feature_image_url?`<img src="${e.feature_image_url}" alt="${e.name}">`:'<div class="me-no-image">No image</div>'}
          <span class="me-event-status ${t}">${G(r)}</span>
        </div>
        <div class="me-event-body">
          <h3 class="me-event-title">${e.name||"Untitled Event"}</h3>
          <div class="me-event-date">${n}</div>
          <div class="me-event-location">${e.location_name||"Location not set"}</div>
          <p class="me-event-description">${e.description||"No description"}</p>
        </div>
        <div class="me-event-actions">
          <button class="me-btn me-btn-secondary me-btn-small me-edit-btn">Edit</button>
          <button class="me-btn me-btn-danger me-btn-small me-delete-btn">Delete</button>
        </div>
      </div>
    `}function ie(e,r,t){const n=e.querySelector(".me-edit-btn"),o=e.querySelector(".me-delete-btn");n.addEventListener("click",()=>{P(r,t)}),o.addEventListener("click",async()=>{if(confirm("Are you sure you want to delete this event?")){o.disabled=!0,o.textContent="Deleting...";try{await te(r.id),g=g.filter(i=>i.id!==r.id),C(t)}catch(i){console.error("Error deleting event:",i),alert("Error deleting event. Please try again."),o.disabled=!1,o.textContent="Delete"}}})}function se(e){let r='<option value="">Select a suburb...</option>';return $.forEach(t=>{const n=t.id===e?"selected":"";r+=`<option value="${t.id}" ${n}>${t.name}</option>`}),`<select class="me-form-input" id="me-form-suburb">${r}</select>`}function P(e,r){const t=!!e,n=e||{},o={feature_image_url:n.feature_image_url||""},i=t?R(n):m.DRAFT,c=i===m.PUBLISHED,l=i===m.REJECTED,d=t&&(c||l),a=document.createElement("div");a.className="me-modal-overlay",a.innerHTML=`
      <div class="me-modal">
        <div class="me-modal-header">
          <h3>${t?"Edit Event":"Submit an Event"}</h3>
        </div>
        <div class="me-modal-body">
          ${t?"":`
            <div class="me-info-box">
              <p><strong>How it works:</strong> Submit your event details and our team will review it within 48 hours. Once approved, your event will appear on the MTNS MADE events calendar.</p>
            </div>
          `}

          ${d?`
            <div class="me-info-box warning">
              <p><strong>Note:</strong> ${l?"This event was not approved. You can edit and resubmit it for review.":"This event is currently published. Any changes you make will require re-approval."}</p>
            </div>
          `:""}

          <div class="me-form-field full-width">
            <label>Event Name <span>*</span></label>
            <input type="text" class="me-form-input" id="me-form-name" value="${n.name||""}" required>
          </div>

          <div class="me-form-row">
            <div class="me-form-field">
              <label>Event Date Start <span>*</span></label>
              <input type="date" class="me-form-input" id="me-form-starts"
                     value="${M(n.date_start)}" required>
            </div>
            <div class="me-form-field">
              <label>Event Date End</label>
              <input type="date" class="me-form-input" id="me-form-ends"
                     value="${M(n.date_end)}">
              <div class="me-hint">Leave blank if single-day event</div>
            </div>
          </div>

          <div class="me-form-field full-width">
            <label>Time</label>
            <input type="text" class="me-form-input" id="me-form-time"
                   value="${n.time_display||""}" placeholder="e.g., 6pm - 8pm">
          </div>

          <div class="me-form-field full-width">
            <label>Location Name <span>*</span></label>
            <input type="text" class="me-form-input" id="me-form-location-name"
                   value="${n.location_name||""}" placeholder="e.g., Blue Mountains Cultural Centre">
          </div>

          <div class="me-form-row">
            <div class="me-form-field">
              <label>Full Street Address</label>
              <input type="text" class="me-form-input" id="me-form-address"
                     value="${n.location_address||""}" placeholder="e.g., 30 Parke Street">
            </div>
            <div class="me-form-field">
              <label>Suburb</label>
              ${se(n.suburb_id)}
            </div>
          </div>

          <div class="me-form-field full-width">
            <label>Event Description <span>*</span></label>
            <textarea class="me-form-input" id="me-form-description"
                      placeholder="Describe your event in detail...">${n.description||""}</textarea>
            <div class="me-hint">A short summary will be automatically generated from this description.</div>
          </div>

          <div class="me-form-field full-width">
            <label>Feature Image <span>*</span></label>
            <div class="me-image-upload ${o.feature_image_url?"has-image":""}" id="me-image-upload">
              ${o.feature_image_url?`<img src="${o.feature_image_url}" alt="Feature">`:""}
              <div class="me-upload-placeholder">
                <span>+</span>
                Click to upload image<br>
                <small>Recommended: 1920x1080px (16:9)</small>
              </div>
              <button type="button" class="me-remove-image">&times;</button>
              <input type="file" id="me-image-input" accept="image/*">
            </div>
          </div>

          <div class="me-form-row">
            <div class="me-form-field">
              <label>RSVP / Tickets Link</label>
              <input type="text" class="me-form-input" id="me-form-rsvp"
                     value="${n.rsvp_link||""}" placeholder="https://...">
              <div class="me-hint">Link to tickets, registration, or RSVP page</div>
              <div class="me-error-msg" id="me-rsvp-error">Link must be complete and include https://</div>
            </div>
            <div class="me-form-field">
              <label>Eventbrite Event ID</label>
              <input type="text" class="me-form-input" id="me-form-eventbrite"
                     value="${n.eventbrite_id||""}" placeholder="e.g., 123456789">
              <div class="me-hint">Optional: For Eventbrite integration</div>
            </div>
          </div>

        </div>
        <div class="me-modal-footer">
          <button class="me-btn me-btn-secondary" id="me-modal-cancel">Cancel</button>
          ${t&&i===m.DRAFT?`
            <button class="me-btn me-btn-secondary" id="me-modal-save-draft">Save Draft</button>
          `:""}
          <button class="me-btn me-btn-success" id="me-modal-submit">
            ${t?c||l?"Submit for Re-Review":"Update & Submit":"Submit for Review"}
          </button>
        </div>
      </div>
    `,document.body.appendChild(a);const s=a.querySelector("#me-image-upload"),v=a.querySelector("#me-image-input");s.addEventListener("click",p=>{if(p.target.classList.contains("me-remove-image")){p.stopPropagation(),o.feature_image_url="",o.newImageFile=null,s.classList.remove("has-image");const f=s.querySelector("img");f&&f.remove();return}v.click()}),v.addEventListener("change",async p=>{const f=p.target.files[0];if(!f)return;const y=new FileReader;y.onload=k=>{o.newImageFile=f,s.classList.add("has-image");let b=s.querySelector("img");b||(b=document.createElement("img"),s.insertBefore(b,s.firstChild)),b.src=k.target.result,b.alt="Feature"},y.readAsDataURL(f)});const u=a.querySelector("#me-form-rsvp"),h=a.querySelector("#me-rsvp-error");u.addEventListener("blur",()=>{const p=q(u.value);u.classList.toggle("error",!p&&u.value),u.classList.toggle("valid",p&&u.value),h.classList.toggle("visible",!p&&u.value)}),a.addEventListener("click",p=>{p.target===a&&a.remove()}),a.querySelector("#me-modal-cancel").addEventListener("click",()=>a.remove());const x=a.querySelector("#me-modal-save-draft");x&&x.addEventListener("click",async()=>{await A(a,n,o,r,!1)}),a.querySelector("#me-modal-submit").addEventListener("click",async()=>{await A(a,n,o,r,!0,c)})}async function A(e,r,t,n,o,i=!1){var k;const c=!!r.id,l=e.querySelector("#me-form-name").value.trim(),d=e.querySelector("#me-form-starts").value,a=e.querySelector("#me-form-ends").value,s=e.querySelector("#me-form-location-name").value.trim(),v=e.querySelector("#me-form-description").value.trim(),u=t.feature_image_url,h=t.newImageFile;if(!l){alert("Please enter an event name");return}if(!d){alert("Please set when the event starts");return}if(o){if(!s){alert("Please enter a location name");return}if(!v){alert("Please enter an event description");return}if(!u&&!h){alert("Please upload a feature image");return}}const x=e.querySelector("#me-form-rsvp").value.trim();if(x&&!q(x)){alert("Please enter a valid RSVP link URL");return}const p=e.querySelector("#me-form-suburb").value||null,f=e.querySelector("#me-modal-submit"),y=e.querySelector("#me-modal-save-draft");f.disabled=!0,f.textContent=o?"Submitting...":"Saving...",y&&(y.disabled=!0);try{I("Saving event...","Please wait");let b=u;h&&(I("Uploading image...","Please wait"),b=await ne(h));const le=c?r.slug:await J(l),F={memberstack_id:E.id,member_contact_email:((k=E.auth)==null?void 0:k.email)||"",name:l,slug:le,date_start:d?new Date(d).toISOString():null,date_end:a?new Date(a).toISOString():null,date_expiry:Y(a||d),time_display:e.querySelector("#me-form-time").value.trim()||null,location_name:s||null,location_address:e.querySelector("#me-form-address").value.trim()||null,suburb_id:p,description:v||null,feature_image_url:b||null,rsvp_link:X(x)||null,eventbrite_id:e.querySelector("#me-form-eventbrite").value.trim()||null,is_draft:!0,is_archived:!1};I("Saving to database...","Please wait");let _;if(c){_=await ee(r.id,F,o);const j=g.findIndex(de=>de.id===r.id);j>-1&&(g[j]=_)}else _=await Q(F,o),g.unshift(_);T(),e.remove(),C(n),o&&alert(c?"Your event has been updated and submitted for review.":"Your event has been submitted for review. We'll notify you once it's approved.")}catch(b){console.error("Error saving event:",b),T(),alert("Error saving event. Please try again."),f.disabled=!1,f.textContent=o?"Submit for Review":"Save",y&&(y.disabled=!1)}}document.readyState==="loading"?document.addEventListener("DOMContentLoaded",N):N()})();
