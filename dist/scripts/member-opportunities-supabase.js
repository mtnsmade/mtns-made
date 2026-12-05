(function(){console.log("Member opportunities Supabase script loaded");const E="https://epszwomtxkpjegbjbixr.supabase.co",y="sb_publishable_567NLTP3qU8_ONMFs44eow_WoNrIlCH";async function u(e,o){const t=window.$memberstackDom,r=(t&&typeof t.getMemberCookie=="function"?await t.getMemberCookie():"")||"",i=await fetch(`${E}/functions/v1/${e}`,{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${y}`,apikey:y,"X-Member-Token":r},body:JSON.stringify(o)}),a=await i.json().catch(()=>({}));if(!i.ok||a.success===!1){const d=new Error(a.error||`${e} failed`);throw d.status=i.status,d}return a}const k=[{value:"job",label:"Job / Employment"},{value:"commission",label:"Commission"},{value:"collaboration",label:"Collaboration"},{value:"call-for-entries",label:"Call for Entries"},{value:"residency",label:"Residency / Fellowship"},{value:"volunteer",label:"Volunteer"}];let S=null,v=null,l=[],$=[];const s={DRAFT:"draft",PENDING_REVIEW:"pending_review",PUBLISHED:"published",REJECTED:"rejected"},z=`
    .mo-container { font-family: inherit; width: 100%; }
    .mo-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; flex-wrap: wrap; gap: 12px; }
    .mo-header h2 { margin: 0; font-size: 24px; color: #333; }
    .mo-btn { background: #333; color: #fff; border: none; padding: 12px 24px; border-radius: 4px; cursor: pointer; font-size: 14px; transition: background 0.2s; }
    .mo-btn:hover { background: #555; }
    .mo-btn:disabled { background: #999; cursor: not-allowed; }
    .mo-btn-secondary { background: #fff; color: #333; border: 1px solid #ddd; }
    .mo-btn-secondary:hover { background: #f5f5f5; }
    .mo-btn-danger { background: #dc3545; }
    .mo-btn-danger:hover { background: #c82333; }
    .mo-btn-success { background: #28a745; }
    .mo-btn-success:hover { background: #218838; }
    .mo-btn-small { padding: 8px 16px; font-size: 13px; }
    .mo-loading { text-align: center; padding: 60px 20px; color: #666; }
    .mo-empty { text-align: center; padding: 60px 20px; background: #f9f9f9; border-radius: 8px; border: 2px dashed #ddd; }
    .mo-empty p { margin: 0 0 20px 0; color: #666; font-size: 16px; }

    /* Opportunity Cards */
    .mo-list { display: flex; flex-direction: column; gap: 16px; }
    .mo-card { border: 1px solid #e0e0e0; border-radius: 8px; background: #fff; overflow: hidden; }
    .mo-card-header { display: flex; justify-content: space-between; align-items: flex-start; padding: 20px; gap: 12px; }
    .mo-card-title { margin: 0 0 4px 0; font-size: 18px; font-weight: 600; color: #333; }
    .mo-card-meta { font-size: 13px; color: #666; }
    .mo-card-status { flex-shrink: 0; }
    .mo-status { display: inline-block; padding: 4px 10px; border-radius: 12px; font-size: 11px; font-weight: 600; text-transform: uppercase; }
    .mo-status-draft { background: #6c757d; color: #fff; }
    .mo-status-pending_review { background: #ffc107; color: #333; }
    .mo-status-published { background: #28a745; color: #fff; }
    .mo-status-rejected { background: #dc3545; color: #fff; }
    .mo-card-body { padding: 0 20px 16px; }
    .mo-card-description { font-size: 14px; color: #666; line-height: 1.5; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
    .mo-card-actions { display: flex; gap: 10px; padding: 16px 20px; border-top: 1px solid #e0e0e0; background: #fafafa; }
    .mo-card-actions .mo-btn { flex: 1; }

    /* Modal */
    .mo-modal-overlay { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 10000; padding: 20px; }
    .mo-modal { background: #fff; border-radius: 8px; width: 100%; max-width: 700px; max-height: 90vh; overflow-y: auto; }
    .mo-modal-header { padding: 20px 24px; border-bottom: 1px solid #e0e0e0; position: sticky; top: 0; background: #fff; z-index: 1; }
    .mo-modal-header h3 { margin: 0; font-size: 20px; color: #333; }
    .mo-modal-body { padding: 24px; }
    .mo-modal-footer { padding: 20px 24px; border-top: 1px solid #e0e0e0; display: flex; gap: 12px; justify-content: flex-end; position: sticky; bottom: 0; background: #fff; }

    /* Form */
    .mo-form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
    @media (max-width: 600px) { .mo-form-row { grid-template-columns: 1fr; } }
    .mo-form-field { margin-bottom: 20px; }
    .mo-form-field.full-width { grid-column: 1 / -1; }
    .mo-form-field label { display: block; font-size: 14px; font-weight: 600; color: #333; margin-bottom: 8px; }
    .mo-form-field label span { color: #dc3545; }
    .mo-hint { font-size: 12px; color: #666; margin-top: 4px; }
    .mo-form-input { width: 100%; padding: 12px 14px; border: 1px solid #ddd; border-radius: 4px; font-size: 14px; font-family: inherit; box-sizing: border-box; transition: border-color 0.2s; }
    .mo-form-input:focus { outline: none; border-color: #333; }
    .mo-form-input.error { border-color: #dc3545; }
    textarea.mo-form-input { min-height: 120px; resize: vertical; }
    select.mo-form-input { appearance: none; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%23333' d='M6 8L1 3h10z'/%3E%3C/svg%3E"); background-repeat: no-repeat; background-position: right 12px center; padding-right: 36px; }
    .mo-error-msg { font-size: 12px; color: #dc3545; margin-top: 4px; display: none; }
    .mo-error-msg.visible { display: block; }

    /* Info box */
    .mo-info-box { padding: 16px; background: #e8f4fc; border-radius: 8px; margin-bottom: 24px; border-left: 4px solid #007bff; }
    .mo-info-box p { margin: 0; font-size: 14px; color: #333; line-height: 1.5; }
    .mo-info-box.warning { background: #fff3cd; border-left-color: #ffc107; }

    /* Progress overlay */
    .mo-progress-overlay { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(255,255,255,0.95); display: flex; flex-direction: column; align-items: center; justify-content: center; z-index: 10001; }
    .mo-progress-container { text-align: center; max-width: 400px; padding: 40px; }
    .mo-progress-spinner { width: 48px; height: 48px; border: 4px solid #e0e0e0; border-top-color: #333; border-radius: 50%; animation: mo-spin 1s linear infinite; margin: 0 auto 20px; }
    @keyframes mo-spin { to { transform: rotate(360deg); } }
    .mo-progress-status { font-size: 16px; color: #333; margin-bottom: 8px; }
    .mo-progress-detail { font-size: 14px; color: #666; }

    @media (max-width: 480px) {
      .mo-header { flex-direction: column; align-items: stretch; }
      .mo-header h2 { text-align: center; }
      .mo-card-actions { flex-direction: column; }
      .mo-modal-footer { flex-direction: column; }
      .mo-modal-footer .mo-btn { width: 100%; }
    }
  `;function R(e){return e?new Date(e).toLocaleDateString("en-AU",{day:"numeric",month:"short",year:"numeric"}):""}function M(e){return e.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").substring(0,100)}async function N(e){return M(e)}function O(e){if(!e||e.trim()==="")return"";let o=e.trim();/^https?:\/\//i.test(o)||(o="https://"+o);try{return new URL(o),o}catch{return""}}function L(e){if(!e||e.trim()==="")return!0;const o=e.trim();if(!/^https?:\/\//i.test(o))return!1;try{const t=new URL(o);return!!(t.hostname&&t.hostname.includes("."))}catch{return!1}}function P(e){return e.is_archived===!0?s.REJECTED:e.is_draft===!1?s.PUBLISHED:e.is_draft===!0?s.PENDING_REVIEW:s.DRAFT}function U(e){return{[s.DRAFT]:"Draft",[s.PENDING_REVIEW]:"Pending Review",[s.PUBLISHED]:"Published",[s.REJECTED]:"Not Approved"}[e]||e||"Draft"}function I(e){var o;return((o=k.find(t=>t.value===e))==null?void 0:o.label)||e||""}function A(e,o=""){let t=document.querySelector(".mo-progress-overlay");t||(t=document.createElement("div"),t.className="mo-progress-overlay",t.innerHTML=`
        <div class="mo-progress-container">
          <div class="mo-progress-spinner"></div>
          <div class="mo-progress-status"></div>
          <div class="mo-progress-detail"></div>
        </div>`,document.body.appendChild(t)),t.querySelector(".mo-progress-status").textContent=e,t.querySelector(".mo-progress-detail").textContent=o,t.style.display="flex"}function C(){const e=document.querySelector(".mo-progress-overlay");e&&(e.style.display="none")}async function j(){const{data:e,error:o}=await S.from("suburbs").select("id, name").order("name");return o?(console.error("Error loading suburbs:",o),[]):e||[]}async function H(){try{return(await u("manage-opportunity",{action:"member-list"})).opportunities||[]}catch(e){throw console.error("Error loading opportunities:",e),e}}async function B(e){try{return(await u("manage-opportunity",{action:"member-save",fields:e})).opportunity}catch(o){throw console.error("Error creating opportunity:",o),o}}async function F(e,o){try{return(await u("manage-opportunity",{action:"member-save",id:e,fields:o})).opportunity}catch(t){throw console.error("Error updating opportunity:",t),t}}async function J(e){try{await u("manage-opportunity",{action:"member-delete",id:e})}catch(o){throw console.error("Error deleting opportunity:",o),o}}async function Y(){return new Promise(e=>{if(window.$memberstackDom)return e();const o=setInterval(()=>{window.$memberstackDom&&(clearInterval(o),e())},100)})}async function _(){const e=document.querySelector(".member-opportunity-submission");if(!e){console.warn("Could not find .member-opportunity-submission container");return}if(typeof window.supabase>"u"){e.innerHTML='<div class="mo-loading">Error: Supabase library not loaded. Please refresh the page.</div>';return}S=window.supabase.createClient(E,y);const o=document.createElement("style");o.textContent=z,document.head.appendChild(o);const t=document.createElement("div");t.className="mo-container",t.innerHTML='<div class="mo-loading">Loading your listings...</div>',e.appendChild(t);try{await Y();const{data:r}=await window.$memberstackDom.getCurrentMember();if(!r){t.innerHTML='<div class="mo-loading">Please log in to manage listings.</div>';return}v=r;const[i,a]=await Promise.all([j(),H()]);$=i,l=a,h(t)}catch(r){console.error("Error initializing member opportunities:",r),t.innerHTML='<div class="mo-loading">Error loading listings. Please refresh the page.</div>'}}function h(e){if(l.length===0){e.innerHTML=`
        <div class="mo-empty">
          <p>You haven't posted any opportunities yet</p>
          <button class="mo-btn" id="mo-add-first">Post an Opportunity</button>
        </div>`,e.querySelector("#mo-add-first").addEventListener("click",()=>x(null,e));return}e.innerHTML=`
      <div class="mo-header">
        <h2>My Opportunities</h2>
        <button class="mo-btn" id="mo-add-opp">Post New Opportunity</button>
      </div>
      <div class="mo-list">
        ${l.map(o=>V(o)).join("")}
      </div>`,e.querySelector("#mo-add-opp").addEventListener("click",()=>x(null,e)),e.querySelectorAll(".mo-card").forEach(o=>{const t=l.find(r=>r.id===o.dataset.oppId);t&&W(o,t,e)})}function V(e){const o=P(e),r=[I(e.opportunity_type),e.closing_date?`Closes ${R(e.closing_date)}`:""].filter(Boolean).join(" · ");return`
      <div class="mo-card" data-opp-id="${e.id}">
        <div class="mo-card-header">
          <div>
            <h3 class="mo-card-title">${e.name||"Untitled"}</h3>
            <div class="mo-card-meta">${r}</div>
          </div>
          <div class="mo-card-status">
            <span class="mo-status mo-status-${o}">${U(o)}</span>
          </div>
        </div>
        ${e.description?`<div class="mo-card-body"><p class="mo-card-description">${e.description}</p></div>`:""}
        <div class="mo-card-actions">
          <button class="mo-btn mo-btn-secondary mo-btn-small mo-edit-btn">Edit</button>
          <button class="mo-btn mo-btn-danger mo-btn-small mo-delete-btn">Delete</button>
        </div>
      </div>`}function W(e,o,t){e.querySelector(".mo-edit-btn").addEventListener("click",()=>x(o,t)),e.querySelector(".mo-delete-btn").addEventListener("click",async()=>{if(!confirm("Are you sure you want to delete this listing?"))return;const r=e.querySelector(".mo-delete-btn");r.disabled=!0,r.textContent="Deleting...";try{await J(o.id),l=l.filter(i=>i.id!==o.id),h(t)}catch(i){console.error("Error deleting opportunity:",i),alert("Error deleting listing. Please try again."),r.disabled=!1,r.textContent="Delete"}})}function G(e){let o='<option value="">Select a suburb... (optional)</option>';return $.forEach(t=>{o+=`<option value="${t.id}" ${t.id===e?"selected":""}>${t.name}</option>`}),`<select class="mo-form-input" id="mo-form-suburb">${o}</select>`}function K(e){let o='<option value="">Select a type...</option>';return k.forEach(t=>{o+=`<option value="${t.value}" ${t.value===e?"selected":""}>${t.label}</option>`}),`<select class="mo-form-input" id="mo-form-type">${o}</select>`}function x(e,o){const t=!!e,r=e||{},i=t?P(r):s.DRAFT,a=i===s.PUBLISHED,d=i===s.REJECTED,p=t&&(a||d),n=document.createElement("div");n.className="mo-modal-overlay",n.innerHTML=`
      <div class="mo-modal">
        <div class="mo-modal-header">
          <h3>${t?"Edit Listing":"Post an Opportunity"}</h3>
        </div>
        <div class="mo-modal-body">
          ${t?"":`
            <div class="mo-info-box">
              <p><strong>How it works:</strong> Submit your listing and our team will review it within 48 hours. Once approved, it will appear on the MTNS MADE jobs and opportunities board.</p>
            </div>`}
          ${p?`
            <div class="mo-info-box warning">
              <p><strong>Note:</strong> ${d?"This listing was not approved. You can edit and resubmit it for review.":"This listing is currently published. Any changes will require re-approval."}</p>
            </div>`:""}

          <div class="mo-form-field full-width">
            <label>Job / Opportunity Title <span>*</span></label>
            <input type="text" class="mo-form-input" id="mo-form-name" value="${r.name||""}" placeholder="e.g., Seeking textile artist for collaboration">
          </div>

          <div class="mo-form-row">
            <div class="mo-form-field">
              <label>Opportunity Type <span>*</span></label>
              ${K(r.opportunity_type)}
            </div>
            <div class="mo-form-field">
              <label>Trading Name / Business Name</label>
              <input type="text" class="mo-form-input" id="mo-form-org" value="${r.organization||""}" placeholder="Your name or business">
            </div>
          </div>

          <div class="mo-form-row">
            <div class="mo-form-field">
              <label>Closing Date <span>*</span></label>
              <input type="date" class="mo-form-input" id="mo-form-closing" value="${r.closing_date||""}">
            </div>
            <div class="mo-form-field">
              <label>Budget <span>*</span></label>
              <input type="text" class="mo-form-input" id="mo-form-budget" value="${r.budget||""}" placeholder="e.g. $500–1000 AUD">
            </div>
          </div>

          <div class="mo-form-field full-width">
            <label>Summary of Job or Opportunity <span>*</span></label>
            <textarea class="mo-form-input" id="mo-form-description" placeholder="Describe the opportunity, what you're looking for, and any key details...">${r.description||""}</textarea>
          </div>

          <div class="mo-form-field full-width">
            <label>Criteria <span>*</span></label>
            <textarea class="mo-form-input" id="mo-form-criteria" style="min-height:100px" placeholder="List the required or desired attributes for applicants...">${r.criteria||""}</textarea>
            <div class="mo-hint">Required or desired attributes the applicant should have</div>
          </div>

          <div class="mo-form-row">
            <div class="mo-form-field">
              <label>Link to Full Details</label>
              <input type="text" class="mo-form-input" id="mo-form-url" value="${r.opportunity_url||""}" placeholder="https://...">
              <div class="mo-hint">External job listing, application form, etc.</div>
              <div class="mo-error-msg" id="mo-url-error">Link must be complete and include https://</div>
            </div>
            <div class="mo-form-field">
              <label>Suburb</label>
              ${G(r.suburb_id)}
            </div>
          </div>

          <div class="mo-form-field">
            <label style="display:flex;align-items:center;gap:8px;font-weight:400;cursor:pointer">
              <input type="checkbox" id="mo-form-remote" ${r.is_remote?"checked":""}>
              Remote / location flexible
            </label>
          </div>

        </div>
        <div class="mo-modal-footer">
          <button class="mo-btn mo-btn-secondary" id="mo-modal-cancel">Cancel</button>
          <button class="mo-btn mo-btn-success" id="mo-modal-submit">
            ${t?a||d?"Submit for Re-Review":"Update & Submit":"Submit for Review"}
          </button>
        </div>
      </div>`,document.body.appendChild(n);const c=n.querySelector("#mo-form-url"),f=n.querySelector("#mo-url-error");c.addEventListener("blur",()=>{const m=L(c.value);c.classList.toggle("error",!m&&c.value),f.classList.toggle("visible",!m&&c.value)}),n.addEventListener("click",m=>{m.target===n&&n.remove()}),n.querySelector("#mo-modal-cancel").addEventListener("click",()=>n.remove()),n.querySelector("#mo-modal-submit").addEventListener("click",()=>X(n,r,o))}async function X(e,o,t,r){var D;const i=!!o.id,a=e.querySelector("#mo-form-name").value.trim(),d=e.querySelector("#mo-form-type").value,p=e.querySelector("#mo-form-description").value.trim(),n=e.querySelector("#mo-form-budget").value.trim(),c=e.querySelector("#mo-form-criteria").value.trim(),f=e.querySelector("#mo-form-closing").value,m=e.querySelector("#mo-form-url").value.trim();if(!a){alert("Please enter a listing title");return}if(!d){alert("Please select an opportunity type");return}if(!f){alert("Please enter a closing date");return}if(!n){alert("Please enter a budget or remuneration");return}if(!p){alert("Please enter a summary of the opportunity");return}if(!c){alert("Please enter the criteria for applicants");return}if(m&&!L(m)){alert("Please enter a valid link URL");return}const b=e.querySelector("#mo-modal-submit");b.disabled=!0,b.textContent="Submitting...";try{A("Saving listing...","Please wait");const w=i?o.slug:await N(a),T={memberstack_id:v.id,member_contact_email:((D=v.auth)==null?void 0:D.email)||"",name:a,slug:w,opportunity_type:d||null,organization:e.querySelector("#mo-form-org").value.trim()||null,description:p||null,budget:n||null,criteria:c||null,how_to_apply:null,opportunity_url:O(m)||null,closing_date:f||null,suburb_id:e.querySelector("#mo-form-suburb").value||null,is_remote:e.querySelector("#mo-form-remote").checked,is_draft:!0,is_archived:!1};let g;if(i){g=await F(o.id,T);const q=l.findIndex(Q=>Q.id===o.id);q>-1&&(l[q]=g)}else g=await B(T),l.unshift(g);C(),e.remove(),h(t),alert(i?"Your listing has been updated and submitted for review.":"Your listing has been submitted for review. We'll notify you once it's approved.")}catch(w){console.error("Error saving opportunity:",w),C(),alert("Error saving listing. Please try again."),b.disabled=!1,b.textContent="Submit for Review"}}document.readyState==="loading"?document.addEventListener("DOMContentLoaded",_):_()})();
