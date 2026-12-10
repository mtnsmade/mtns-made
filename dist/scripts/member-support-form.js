(function(){const a="https://epszwomtxkpjegbjbixr.supabase.co",p="sb_publishable_567NLTP3qU8_ONMFs44eow_WoNrIlCH";let n=null;const v=`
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
  `,T={not_started:"Not Started",in_progress:"In Progress",feedback_needed:"Feedback Needed",complete:"Complete",stalled:"Stalled"};function E(){if(!document.getElementById("support-form-styles")){const t=document.createElement("style");t.id="support-form-styles",t.textContent=v,document.head.appendChild(t)}}function s(t){if(!t)return"";const o=document.createElement("div");return o.textContent=t,o.innerHTML}async function c(t){var r;const o=(typeof((r=window.$memberstackDom)==null?void 0:r.getMemberCookie)=="function"?await window.$memberstackDom.getMemberCookie():"")||"";return(await fetch(`${a}/functions/v1/submit-support-ticket`,{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${p}`,apikey:p,"X-Member-Token":o},body:JSON.stringify(t)})).json()}async function d(){const t=document.getElementById("support-form-root");if(!t){console.log("Support form container not found");return}E();const o=window.$memberstackDom;if(!o){t.innerHTML="<p>Please log in to submit a support ticket.</p>";return}const{data:e}=await o.getCurrentMember();if(!e){t.innerHTML="<p>Please log in to submit a support ticket.</p>";return}n=e,q(t),await l(),S()}function q(t){t.innerHTML=`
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
    `,document.getElementById("support-form").addEventListener("submit",async o=>{o.preventDefault(),await M(t)})}async function M(t){var g,b,k,x,y;const o=document.getElementById("support-title"),e=document.getElementById("support-description"),r=document.getElementById("support-submit-btn"),i=document.getElementById("support-form-message"),m=o.value.trim(),f=e.value.trim();if(!(!m||!f)){r.disabled=!0,r.textContent="Submitting...",i.innerHTML="";try{const w=await(await fetch(`${a}/functions/v1/submit-support-ticket`,{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${p}`,apikey:p,"X-Member-Token":(typeof((g=window.$memberstackDom)==null?void 0:g.getMemberCookie)=="function"?await window.$memberstackDom.getMemberCookie():"")||""},body:JSON.stringify({mode:"create",memberstackId:n.id,memberName:[(b=n.customFields)==null?void 0:b["first-name"],(k=n.customFields)==null?void 0:k["last-name"]].filter(Boolean).join(" ")||((x=n.auth)==null?void 0:x.email)||"",memberEmail:((y=n.auth)==null?void 0:y.email)||"",title:m,description:f})})).json();if(!w.success)throw new Error(w.error||"Failed to submit ticket");i.innerHTML=`<div class="support-form-message success">Your ticket has been submitted. We'll be in touch soon.</div>`,o.value="",e.value="",await l(t)}catch(h){console.error("Error submitting support ticket:",h),i.innerHTML='<div class="support-form-message error">Something went wrong submitting your ticket. Please try again.</div>'}finally{r.disabled=!1,r.textContent="Submit Ticket"}}}async function l(t){const o=document.getElementById("support-tickets-container");if(o)try{const e=await c({mode:"list",memberstackId:n.id});if(!e.success)throw new Error(e.error||"Failed to load tickets");L(o,e.tickets||[])}catch(e){console.error("Error loading support tickets:",e),o.innerHTML='<p class="support-tickets-empty">Error loading your tickets.</p>'}}async function S(){const t=document.getElementById("support-faq-container");if(t)try{const e=await(await fetch(`${a}/functions/v1/get-member-faqs`,{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${p}`,apikey:p},body:"{}"})).json();if(!e.success||!e.faqs||e.faqs.length===0)return;const r=document.getElementById("support-layout");r&&r.classList.add("has-faq"),t.innerHTML=`
        <div class="support-faq">
          <div class="support-faq-title">Member FAQs</div>
          ${e.faqs.map(i=>`
            <details>
              <summary>${s(i.question)}</summary>
              <div class="support-faq-answer">${i.answer}</div>
            </details>
          `).join("")}
        </div>
      `}catch(o){console.error("Error loading member FAQs:",o)}}function u(t){return new Date(t).toLocaleDateString("en-AU",{day:"numeric",month:"short",year:"numeric"})}function L(t,o){if(o.length===0){t.innerHTML=`<p class="support-tickets-empty">You haven't submitted any support tickets yet.</p>`;return}t.innerHTML=o.map(e=>{const r=T[e.status]||e.status,i=`support-ticket-detail-${s(e.id)}`;return`
        <div class="support-ticket-item">
          <button type="button" class="support-ticket-toggle" data-ticket-id="${s(e.id)}" aria-expanded="false" aria-controls="${i}">
            <div class="support-ticket-header">
              <p class="support-ticket-title">${s(e.title)}</p>
              <span class="support-ticket-status">${s(r)}</span>
            </div>
            <div class="support-ticket-date">Submitted ${u(e.created_at)}</div>
            <div class="support-ticket-more">View ticket and replies</div>
          </button>
          <div class="support-ticket-detail" id="${i}" hidden></div>
        </div>
      `}).join(""),t.querySelectorAll(".support-ticket-toggle").forEach(e=>{e.addEventListener("click",()=>$(e))})}async function $(t){const o=document.getElementById(t.getAttribute("aria-controls")),e=t.querySelector(".support-ticket-more");if(!o)return;const r=o.hidden;if(o.hidden=!r,t.setAttribute("aria-expanded",r?"true":"false"),e&&(e.textContent=r?"Hide ticket":"View ticket and replies"),!!r){o.innerHTML='<p class="support-tickets-empty">Loading...</p>';try{const i=await c({mode:"get",ticketId:t.dataset.ticketId});if(!i.success||!i.ticket)throw new Error(i.error||"Failed to load ticket");z(o,i.ticket)}catch(i){console.error("Error loading support ticket:",i),o.innerHTML='<p class="support-tickets-empty">Error loading this ticket. Please try again.</p>'}}}function z(t,o){const e=o.replies||[];t.innerHTML=`
      <p class="support-ticket-label">Your message</p>
      <p class="support-ticket-description">${s(o.description||"")}</p>
      <p class="support-ticket-label">Replies from MTNS MADE</p>
      ${e.length===0?`<p class="support-tickets-empty">No replies yet. We'll email you when we reply.</p>`:e.map(r=>`
          <div class="support-ticket-reply">
            <div class="support-ticket-reply-meta">${u(r.created_at)}</div>
            <div class="support-ticket-reply-body">${s(r.body)}</div>
            ${r.image_url?`<img src="${s(r.image_url)}" alt="Screenshot attached to this reply" loading="lazy">`:""}
          </div>
        `).join("")}
    `}document.readyState==="loading"?document.addEventListener("DOMContentLoaded",d):d()})();
