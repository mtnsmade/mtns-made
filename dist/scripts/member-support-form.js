(function(){const a="https://epszwomtxkpjegbjbixr.supabase.co",n="sb_publishable_567NLTP3qU8_ONMFs44eow_WoNrIlCH";let i=null;const k=`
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
  `,w={not_started:"Not Started",in_progress:"In Progress",feedback_needed:"Feedback Needed",complete:"Complete",stalled:"Stalled"};function v(){if(!document.getElementById("support-form-styles")){const t=document.createElement("style");t.id="support-form-styles",t.textContent=k,document.head.appendChild(t)}}function p(t){if(!t)return"";const e=document.createElement("div");return e.textContent=t,e.innerHTML}async function u(){const t=document.getElementById("support-form-root");if(!t){console.log("Support form container not found");return}v();const e=window.$memberstackDom;if(!e){t.innerHTML="<p>Please log in to submit a support ticket.</p>";return}const{data:o}=await e.getCurrentMember();if(!o){t.innerHTML="<p>Please log in to submit a support ticket.</p>";return}i=o,q(t),await c(),E()}function q(t){t.innerHTML=`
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
    `,document.getElementById("support-form").addEventListener("submit",async e=>{e.preventDefault(),await T(t)})}async function T(t){var l,f,b,g,x;const e=document.getElementById("support-title"),o=document.getElementById("support-description"),r=document.getElementById("support-submit-btn"),s=document.getElementById("support-form-message"),d=e.value.trim(),m=o.value.trim();if(!(!d||!m)){r.disabled=!0,r.textContent="Submitting...",s.innerHTML="";try{const h=await(await fetch(`${a}/functions/v1/submit-support-ticket`,{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${n}`,apikey:n,"X-Member-Token":(typeof((l=window.$memberstackDom)==null?void 0:l.getMemberCookie)=="function"?await window.$memberstackDom.getMemberCookie():"")||""},body:JSON.stringify({mode:"create",memberstackId:i.id,memberName:[(f=i.customFields)==null?void 0:f["first-name"],(b=i.customFields)==null?void 0:b["last-name"]].filter(Boolean).join(" ")||((g=i.auth)==null?void 0:g.email)||"",memberEmail:((x=i.auth)==null?void 0:x.email)||"",title:d,description:m})})).json();if(!h.success)throw new Error(h.error||"Failed to submit ticket");s.innerHTML=`<div class="support-form-message success">Your ticket has been submitted. We'll be in touch soon.</div>`,e.value="",o.value="",await c(t)}catch(y){console.error("Error submitting support ticket:",y),s.innerHTML='<div class="support-form-message error">Something went wrong submitting your ticket. Please try again.</div>'}finally{r.disabled=!1,r.textContent="Submit Ticket"}}}async function c(t){var o;const e=document.getElementById("support-tickets-container");if(e)try{const s=await(await fetch(`${a}/functions/v1/submit-support-ticket`,{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${n}`,apikey:n,"X-Member-Token":(typeof((o=window.$memberstackDom)==null?void 0:o.getMemberCookie)=="function"?await window.$memberstackDom.getMemberCookie():"")||""},body:JSON.stringify({mode:"list",memberstackId:i.id})})).json();if(!s.success)throw new Error(s.error||"Failed to load tickets");S(e,s.tickets||[])}catch(r){console.error("Error loading support tickets:",r),e.innerHTML='<p class="support-tickets-empty">Error loading your tickets.</p>'}}async function E(){const t=document.getElementById("support-faq-container");if(t)try{const o=await(await fetch(`${a}/functions/v1/get-member-faqs`,{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${n}`,apikey:n},body:"{}"})).json();if(!o.success||!o.faqs||o.faqs.length===0)return;const r=document.getElementById("support-layout");r&&r.classList.add("has-faq"),t.innerHTML=`
        <div class="support-faq">
          <div class="support-faq-title">Member FAQs</div>
          ${o.faqs.map(s=>`
            <details>
              <summary>${p(s.question)}</summary>
              <div class="support-faq-answer">${s.answer}</div>
            </details>
          `).join("")}
        </div>
      `}catch(e){console.error("Error loading member FAQs:",e)}}function S(t,e){if(e.length===0){t.innerHTML=`<p class="support-tickets-empty">You haven't submitted any support tickets yet.</p>`;return}t.innerHTML=e.map(o=>{const r=new Date(o.created_at).toLocaleDateString("en-AU",{day:"numeric",month:"short",year:"numeric"}),s=w[o.status]||o.status;return`
        <div class="support-ticket-item">
          <div class="support-ticket-header">
            <p class="support-ticket-title">${p(o.title)}</p>
            <span class="support-ticket-status">${p(s)}</span>
          </div>
          <div class="support-ticket-date">Submitted ${r}</div>
        </div>
      `}).join("")}document.readyState==="loading"?document.addEventListener("DOMContentLoaded",u):u()})();
