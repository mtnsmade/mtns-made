(function(){console.log("Member edit profile Supabase script loaded");const k="https://epszwomtxkpjegbjbixr.supabase.co",v="sb_publishable_567NLTP3qU8_ONMFs44eow_WoNrIlCH";async function S(e,r){const i=window.$memberstackDom,s=(i&&typeof i.getMemberCookie=="function"?await i.getMemberCookie():"")||"",o=await fetch(`${k}/functions/v1/${e}`,{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${v}`,apikey:v,"X-Member-Token":s},body:JSON.stringify(r)}),n=await o.json().catch(()=>({}));if(!o.ok||n.success===!1){const a=new Error(n.error||`${e} failed`);throw a.status=o.status,a}return n}async function X(e,r,i){const s=await S("member-upload",{action:"sign",bucket:e,path:r}),{error:o}=await b.storage.from(e).uploadToSignedUrl(s.path,s.token,i,{cacheControl:"3600",contentType:i.type||void 0});if(o)throw o;return s.publicUrl}async function C(e,r={}){try{const i=window.$memberstackDom,s=(i&&typeof i.getMemberCookie=="function"?await i.getMemberCookie():"")||"",o=await fetch(`${k}/functions/v1/member-self`,{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${v}`,apikey:v,"X-Member-Token":s},body:JSON.stringify({action:e,...r})}),n=await o.json().catch(()=>({}));return o.ok?{data:"member"in n?n.member:n,error:null}:{data:null,error:{message:n.error||`member-self ${e} failed`,status:o.status}}}catch(i){return{data:null,error:i}}}const I="member-images",V=["small-business","large-business","not-for-profit","partner","spaces-suppliers"],Q="spaces-suppliers",J=["Bilpin","Penrith"],A=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];let b=null,m=null,h=null,y={directories:[],subDirectories:[],spaceCategories:[],supplierCategories:[]},E=[],t={firstName:"",lastName:"",email:"",profileImageUrl:"",profileImageFile:null,featureImageUrl:"",featureImageFile:null,bio:"",businessName:"",suburb:null,businessAddress:"",displayAddress:!1,openingHours:{monday:"",tuesday:"",wednesday:"",thursday:"",friday:"",saturday:"",sunday:""},displayOpeningHours:!1,spaceOrSupplier:null,chosenDirectories:[],spaceCategories:[],supplierCategories:[],website:"",instagram:"",facebook:"",linkedin:"",tiktok:"",youtube:""};const K=`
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
  `;function ee(){return new Promise((e,r)=>{let i=0;const s=50,o=setInterval(()=>{i++,window.$memberstackDom&&window.supabase?(clearInterval(o),e()):i>=s&&(clearInterval(o),r(new Error("Dependencies not loaded")))},100)})}function O(e){return V.includes(e)}function te(e){return e===Q}const re={emerging:"Emerging",professional:"Professional","not-for-profit":"Not For Profit","small-business":"Small Business","large-business":"Large Business","spaces-suppliers":"Spaces / Suppliers",partner:"Partner"};function ie(){return Array.isArray(m==null?void 0:m.planConnections)&&m.planConnections.length>0}function se(){var i;const e=((i=m==null?void 0:m.customFields)==null?void 0:i["membership-type"])||"",r=re[e]||"Not set";return ie()?`
        <div class="ep-section" id="membership-type">
          <h3 class="ep-section-title">Membership Type</h3>
          <p class="ep-section-description">Current plan: <strong>${f(r)}</strong></p>
          <button type="button" class="ep-btn ep-btn-secondary" id="ep-manage-membership-btn">Manage / Change Membership Type</button>
          <p class="ep-section-description" style="margin-top:8px;font-size:13px;">Opens Stripe's secure billing portal, where you can switch tiers, update your payment method, or view invoices.</p>
        </div>
      `:`
      <div class="ep-section" id="membership-type">
        <h3 class="ep-section-title">Membership Type</h3>
        <p class="ep-section-description">Your membership isn't fully set up yet - you'll need to complete checkout before you can manage your plan here.</p>
        <a href="/join" class="ep-btn ep-btn-secondary" style="text-decoration:none;display:inline-block;">Complete Your Membership</a>
      </div>
    `}const M={instagram:{baseUrl:"https://www.instagram.com/",patterns:[/instagram\.com\/([^\/\?]+)/i,/^@?([a-zA-Z0-9._]+)$/]},facebook:{baseUrl:"https://www.facebook.com/",patterns:[/facebook\.com\/([^\/\?]+)/i,/^([a-zA-Z0-9.]+)$/]},linkedin:{baseUrl:"https://www.linkedin.com/in/",patterns:[/linkedin\.com\/(in|company)\/([^\/\?]+)/i,/^([a-zA-Z0-9-]+)$/]},tiktok:{baseUrl:"https://www.tiktok.com/@",patterns:[/tiktok\.com\/@?([^\/\?]+)/i,/^@?([a-zA-Z0-9._]+)$/]},youtube:{baseUrl:"https://www.youtube.com/",patterns:[/youtube\.com\/(channel|c|user|@)\/([^\/\?]+)/i,/youtube\.com\/([^\/\?]+)/i,/^@?([a-zA-Z0-9_-]+)$/]}};function q(e,r=null){if(!e||!e.trim())return{valid:!0,url:""};if(e=e.trim(),e.includes(" "))return{valid:!1,error:"Please enter only one URL (no spaces)"};if((e.match(/https?:\/\//gi)||[]).length>1)return{valid:!1,error:"Please enter only one URL"};if(/^https?:\/\//i.test(e))try{return new URL(e),{valid:!0,url:e}}catch{return{valid:!1,error:"Invalid URL format"}}if(r==="website")return/^[a-zA-Z0-9][a-zA-Z0-9-]*\.[a-zA-Z]{2,}/.test(e)?{valid:!0,url:"https://"+e}:{valid:!1,error:"Please enter a full website URL"};if(r&&M[r]){const s=M[r];if(e.toLowerCase().includes(r.toLowerCase()+".com"))return{valid:!0,url:"https://"+e.replace(/^(https?:\/\/)?/i,"")};for(const o of s.patterns){const n=e.match(o);if(n){const a=n[n.length-1];return a.toLowerCase()===r.toLowerCase()?{valid:!1,error:`Please enter your ${r} profile URL or username`}:{valid:!0,url:s.baseUrl+a.replace(/^@/,"")}}}return{valid:!1,error:`Please enter a valid ${r} URL or username`}}return{valid:!1,error:"Invalid URL"}}function oe(){const e=[];return["website","instagram","facebook","linkedin","tiktok","youtube"].forEach(i=>{const s=t[i];if(s&&s.trim()){const o=q(s,i);o.valid?t[i]=o.url:e.push({platform:i,error:o.error})}}),e}function f(e){if(!e)return"";const r=document.createElement("div");return r.textContent=e,r.innerHTML}async function ae(){try{const{data:e}=await b.from("directories").select("id, name, slug").order("display_order"),{data:r}=await b.from("sub_directories").select("id, name, slug, directory_id").order("name"),{data:i}=await b.from("creative_space_categories").select("id, name, slug").order("name"),{data:s}=await b.from("supplier_categories").select("id, name, slug").order("name");return y={directories:e||[],subDirectories:r||[],spaceCategories:i||[],supplierCategories:s||[]},y}catch(e){throw console.error("Error loading categories:",e),e}}async function ne(){try{const{data:e,error:r}=await b.from("suburbs").select("id, name").order("name");if(r)throw r;return E=e||[],E}catch(e){return console.error("Error loading suburbs:",e),[]}}async function le(e){try{let{data:r,error:i}=await C("get");if(!i&&!r&&(i={message:"Member record not found"}),console.log("Loaded member data:",r,i),i)throw console.error("Error loading member:",i),i;if(i)throw i;if(!r)return null;h=r;const{data:s}=await b.from("member_sub_directories").select("sub_directory_id").eq("member_id",r.id),{data:o}=await b.from("member_space_categories").select("space_category_id").eq("member_id",r.id),{data:n}=await b.from("member_supplier_categories").select("supplier_category_id").eq("member_id",r.id);if(t.firstName=r.first_name||"",t.lastName=r.last_name||"",t.email=r.email||"",t.profileImageUrl=r.profile_image_url||"",t.featureImageUrl=r.header_image_url||"",t.bio=r.bio||"",t.businessName=r.business_name||"",t.businessAddress=r.business_address||"",t.displayAddress=r.show_address||!1,t.displayOpeningHours=r.show_opening_hours||!1,r.suburb_id){const a=E.find(l=>l.id===r.suburb_id);a&&(t.suburb={id:a.id,name:a.name})}return A.forEach(a=>{t.openingHours[a.toLowerCase()]=r[`opening_${a.toLowerCase()}`]||""}),r.is_creative_space?t.spaceOrSupplier="space":r.is_supplier&&(t.spaceOrSupplier="supplier"),t.chosenDirectories=(s||[]).map(a=>a.sub_directory_id),t.spaceCategories=(o||[]).map(a=>a.space_category_id),t.supplierCategories=(n||[]).map(a=>a.supplier_category_id),t.website=r.website||"",t.instagram=r.instagram||"",t.facebook=r.facebook||"",t.linkedin=r.linkedin||"",t.tiktok=r.tiktok||"",t.youtube=r.youtube||"",r}catch(r){return console.error("Error loading member data:",r),null}}const N=3*1024*1024,_=2e3;function U(e,r,i){const s=document.getElementById(`${e}-compression-status`);s&&(s.textContent=r,s.className="ep-compression-status"+(i?` ${i}`:""))}async function pe(e,r){const i=(e.size/1024/1024).toFixed(1);return e.size<=N?(console.log(`Image ${e.name} is ${i}MB - no compression needed`),{file:e,compressed:!1,originalSize:i,finalSize:i}):(console.log(`Compressing image ${e.name} from ${i}MB...`),U(r,`Compressing image (${i}MB)...`,"compressing"),new Promise((s,o)=>{const n=new Image,a=document.createElement("canvas"),l=a.getContext("2d");n.onload=()=>{let{width:c,height:p}=n;if(c>_||p>_){const u=Math.min(_/c,_/p);c=Math.round(c*u),p=Math.round(p*u)}a.width=c,a.height=p,l.drawImage(n,0,0,c,p);const d=u=>{a.toBlob(x=>{if(!x){o(new Error("Failed to compress image"));return}const w=(x.size/1024/1024).toFixed(1);if(console.log(`Compressed to ${w}MB at quality ${u}`),x.size<=N||u<=.3){const $=new File([x],e.name,{type:"image/jpeg",lastModified:Date.now()});s({file:$,compressed:!0,originalSize:i,finalSize:w})}else d(u-.1)},"image/jpeg",u)};d(.8)},n.onerror=()=>o(new Error("Failed to load image for compression")),n.src=URL.createObjectURL(e)}))}async function D(e,r,i){try{const{file:s,compressed:o,originalSize:n,finalSize:a}=await pe(e,i);o?U(i,`Compressed from ${n}MB to ${a}MB`,"success"):U(i,"","");try{const d=((await S("member-upload",{action:"list",bucket:I})).files||[]).filter(u=>u.name.startsWith(`${i}_`)).map(u=>u.name);d.length>0&&(await S("member-upload",{action:"remove",bucket:I,paths:d}),console.log(`Deleted ${d.length} old ${i} image(s)`))}catch(p){console.warn("Error deleting old images:",p)}const l=`${i}_${Date.now()}.jpg`;return await X(I,l,s)}catch(s){throw console.error(`Error uploading ${i} image:`,s),s}}async function ce(){var s,o,n,a,l,c;const e=m.id;let r=t.profileImageUrl,i=t.featureImageUrl;if(t.profileImageFile)try{r=await D(t.profileImageFile,e,"profile")}catch(p){console.error("Profile image upload failed:",p);const d=p.message||"";throw d.includes("quota")||d.includes("storage")||d.includes("limit")?new Error("STORAGE_QUOTA"):new Error("PROFILE_IMAGE_UPLOAD")}if(t.featureImageFile)try{i=await D(t.featureImageFile,e,"feature")}catch(p){console.error("Feature image upload failed:",p);const d=p.message||"";throw d.includes("quota")||d.includes("storage")||d.includes("limit")?new Error("STORAGE_QUOTA"):new Error("FEATURE_IMAGE_UPLOAD")}try{const p=((s=h==null?void 0:h.membership_type)==null?void 0:s.slug)||"",u=O(p)?t.businessName||`${t.firstName} ${t.lastName}`.trim():`${t.firstName} ${t.lastName}`.trim(),x=!!r,w=!!i,$=t.bio&&t.bio.length>=20,H=t.chosenDirectories.length>0||t.spaceCategories.length>0||t.supplierCategories.length>0,R=!!((o=t.suburb)!=null&&o.id),P=x&&w&&$&&H&&R,j=(h==null?void 0:h.profile_completed_at)||(P?new Date().toISOString():null);console.log("Profile completion check:",{hasProfileImage:x,hasFeatureImage:w,hasBio:$,hasCategories:H,hasLocation:R,isProfileComplete:P,profileCompletedAt:j});const Ue={first_name:t.firstName,last_name:t.lastName,name:u,profile_image_url:r,header_image_url:i,bio:t.bio,business_name:t.businessName||null,suburb_id:((n=t.suburb)==null?void 0:n.id)||null,show_address:t.displayAddress,show_opening_hours:t.displayOpeningHours,opening_monday:t.openingHours.monday||null,opening_tuesday:t.openingHours.tuesday||null,opening_wednesday:t.openingHours.wednesday||null,opening_thursday:t.openingHours.thursday||null,opening_friday:t.openingHours.friday||null,opening_saturday:t.openingHours.saturday||null,opening_sunday:t.openingHours.sunday||null,website:t.website||null,instagram:t.instagram||null,facebook:t.facebook||null,linkedin:t.linkedin||null,tiktok:t.tiktok||null,youtube:t.youtube||null,is_creative_space:t.spaceOrSupplier==="space",is_supplier:t.spaceOrSupplier==="supplier",profile_complete:P,profile_completed_at:j},W=(a=m.customFields)==null?void 0:a["membership-type"];let Pe;if(W){const{data:G}=await b.from("membership_types").select("id").eq("slug",W).maybeSingle();G&&(Pe=G.id)}const{data:T,error:Y}=await C("save",{fields:{first_name:((l=m.customFields)==null?void 0:l["first-name"])||t.firstName||null,last_name:((c=m.customFields)==null?void 0:c["last-name"])||t.lastName||null,...Ue}});if(Y)throw Y;const Te=(T==null?void 0:T.id)||(h==null?void 0:h.id),{error:Z}=await C("categories-save",{sub_directory_ids:t.chosenDirectories,space_category_ids:t.spaceCategories,supplier_category_ids:t.supplierCategories});if(Z)throw new Error(Z.message||"Could not save categories");console.log("Profile saved to Supabase successfully"),await de(Te),console.log("Profile synced to Webflow successfully")}catch(p){throw console.error("Error saving profile:",p),new Error("DATABASE_SAVE")}}async function de(e){var r;try{const{data:i,error:s}=await C("get");if(s||!i){console.warn("Failed to fetch member for Webflow sync:",s);return}const o=await fetch(`${k}/functions/v1/sync-to-webflow`,{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${v}`,apikey:v,"X-Member-Token":(typeof((r=window.$memberstackDom)==null?void 0:r.getMemberCookie)=="function"?await window.$memberstackDom.getMemberCookie():"")||""},body:JSON.stringify({type:"UPDATE",table:"members",schema:"public",record:i,old_record:null})});if(o.ok)console.log("Webflow sync completed");else{const n=await o.text();console.warn("Webflow sync returned error:",o.status,n)}}catch(i){console.warn("Failed to sync to Webflow:",i)}}async function ue(e,r=null){try{const i={memberstack_id:m.id,activity_type:e};r&&(i.entity_type=r.type||null,i.entity_id=r.id||null,i.entity_name=r.name||null),await S("log-activity",i)}catch(i){console.warn("Failed to log activity:",i)}}function me(e){var o;const r=(o=m==null?void 0:m.customFields)==null?void 0:o["membership-type"],i=O(r),s=te(r);e.innerHTML=`
      <div class="ep-container">
        <div class="ep-form">
          <div class="ep-error-banner" id="ep-error-banner" style="display: none;"></div>
          <div class="ep-success-banner" id="ep-success-banner" style="display: none;"></div>

          ${fe()}
          ${i?ge():""}
          ${be(s)}
          ${xe()}
          ${se()}

          <div class="ep-btn-row">
            <a href="/profile/start" class="ep-btn ep-btn-secondary" style="text-decoration: none; text-align: center;">Cancel</a>
            <button type="button" class="ep-btn" id="ep-save-btn">Save Changes</button>
          </div>
        </div>
      </div>
    `,we(e,i,s)}function fe(){return`
      <div class="ep-section">
        <h3 class="ep-section-title">About You</h3>
        <p class="ep-section-description">Basic information about you and your creative practice.</p>

        <div class="ep-image-row">
          <div class="ep-form-field">
            <label>Profile Image <span class="required">*</span></label>
            <div class="ep-image-upload" id="profile-upload">
              ${t.profileImageUrl?`<img src="${t.profileImageUrl}" class="ep-image-preview profile" alt="Profile preview">
                   <button type="button" class="ep-image-remove" data-remove="profile">&times;</button>`:`<input type="file" accept="image/*" id="profile-file-input">
                   <div class="ep-image-upload-text">
                    <strong>Click to upload</strong><br>
                    Square image recommended
                  </div>`}
            </div>
            <div class="ep-hint">Square image recommended. Large images will be automatically compressed.</div>
            <div class="ep-compression-status" id="profile-compression-status"></div>
          </div>

          <div class="ep-form-field">
            <label>Feature Image <span class="required">*</span></label>
            <div class="ep-image-upload" id="feature-upload">
              ${t.featureImageUrl?`<img src="${t.featureImageUrl}" class="ep-image-preview" alt="Feature preview">
                   <button type="button" class="ep-image-remove" data-remove="feature">&times;</button>`:`<input type="file" accept="image/*" id="feature-file-input">
                   <div class="ep-image-upload-text">
                    <strong>Click to upload</strong><br>
                    Landscape image recommended
                  </div>`}
            </div>
            <div class="ep-hint">Landscape image recommended. Large images will be automatically compressed.</div>
            <div class="ep-compression-status" id="feature-compression-status"></div>
          </div>
        </div>

        <div class="ep-form-field">
          <label>First Name <span class="required">*</span></label>
          <input type="text" class="ep-form-input" id="ep-first-name" value="${f(t.firstName)}" placeholder="Enter your first name">
        </div>

        <div class="ep-form-field">
          <label>Last Name <span class="required">*</span></label>
          <input type="text" class="ep-form-input" id="ep-last-name" value="${f(t.lastName)}" placeholder="Enter your last name">
        </div>

        <div class="ep-form-field">
          <label>Email Address</label>
          <input type="email" class="ep-form-input" id="ep-email" value="${f(t.email)}" readonly>
          <div class="ep-hint">Email cannot be changed here. Contact support if you need to update it.</div>
        </div>

        <div class="ep-form-field">
          <label>Location <span class="required">*</span></label>
          <select class="ep-form-input" id="ep-suburb-select">
            <option value="">Select your suburb...</option>
            ${E.filter(e=>{var r;return!J.includes(e.name)||((r=t.suburb)==null?void 0:r.id)===e.id}).map(e=>{var r;return`<option value="${e.id}" ${((r=t.suburb)==null?void 0:r.id)===e.id?"selected":""}>${e.name}</option>`}).join("")}
          </select>
        </div>

        <div class="ep-form-field">
          <label>Public Bio <span class="required">*</span></label>
          <textarea class="ep-form-input" id="ep-bio" maxlength="2000" placeholder="Tell us about your creative practice, skills, and what you offer...">${f(t.bio)}</textarea>
          <div class="ep-char-count"><span id="ep-bio-count">${t.bio.length}</span> / 2000 characters</div>
        </div>
      </div>
    `}function ge(){return`
      <div class="ep-section">
        <h3 class="ep-section-title">Business Details</h3>
        <p class="ep-section-description">Information about your business or organization.</p>

        <div class="ep-form-field">
          <label>Business / Trading Name <span class="required">*</span></label>
          <input type="text" class="ep-form-input" id="ep-business-name" value="${f(t.businessName)}" placeholder="Enter your business or trading name">
        </div>

        <div class="ep-form-field">
          <label>Business Address</label>
          <input type="text" class="ep-form-input" id="ep-address" value="${f(t.businessAddress)}" placeholder="Enter your business address">
          <div class="ep-hint">This is where customers can find you</div>
        </div>

        <div class="ep-toggle-field">
          <span class="ep-toggle-label">Display address publicly on my profile</span>
          <label class="ep-toggle">
            <input type="checkbox" id="ep-display-address" ${t.displayAddress?"checked":""}>
            <span class="ep-toggle-slider"></span>
          </label>
        </div>

        <div class="ep-form-field">
          <label>Opening Hours</label>
          <div class="ep-hours-grid">
            ${A.map(e=>`
              <div class="ep-hours-row">
                <span class="ep-hours-day">${e}</span>
                <input type="text" class="ep-hours-input" id="ep-hours-${e.toLowerCase()}"
                  value="${f(t.openingHours[e.toLowerCase()])}"
                  placeholder="e.g., 9am - 5pm or Closed">
              </div>
            `).join("")}
          </div>
        </div>

        <div class="ep-toggle-field">
          <span class="ep-toggle-label">Display opening hours publicly on my profile</span>
          <label class="ep-toggle">
            <input type="checkbox" id="ep-display-hours" ${t.displayOpeningHours?"checked":""}>
            <span class="ep-toggle-slider"></span>
          </label>
        </div>
      </div>
    `}function be(e){return`
      <div class="ep-section">
        <h3 class="ep-section-title">Categories</h3>
        <p class="ep-section-description">Select the categories that best describe your work.</p>

        <div id="categories-container">
          ${e?he():ve()}
        </div>
      </div>
    `}function he(){return`
      <div class="ep-form-field">
        <label>What type of listing are you? <span class="required">*</span></label>
        <div class="ep-radio-group">
          <label class="ep-radio-item ${t.spaceOrSupplier==="space"?"selected":""}" id="radio-space">
            <input type="radio" name="space-supplier" value="space" ${t.spaceOrSupplier==="space"?"checked":""}>
            <div class="ep-radio-item-title">Creative Space</div>
            <div class="ep-radio-item-desc">Studios, venues, galleries, etc.</div>
          </label>
          <label class="ep-radio-item ${t.spaceOrSupplier==="supplier"?"selected":""}" id="radio-supplier">
            <input type="radio" name="space-supplier" value="supplier" ${t.spaceOrSupplier==="supplier"?"checked":""}>
            <div class="ep-radio-item-title">Supplier</div>
            <div class="ep-radio-item-desc">Materials, services, equipment, etc.</div>
          </label>
        </div>
      </div>
      <div id="space-supplier-categories" style="${t.spaceOrSupplier?"":"display: none;"}">
        ${t.spaceOrSupplier==="space"?F():""}
        ${t.spaceOrSupplier==="supplier"?z():""}
      </div>
    `}function F(){let e='<div class="ep-category-section"><div style="font-weight:600;margin-bottom:12px;">Select Space Categories</div><div class="ep-category-grid">';return y.spaceCategories.forEach(r=>{const i=t.spaceCategories.includes(r.id);e+=`
        <label class="ep-category-item ${i?"selected":""}" data-id="${r.id}">
          <input type="checkbox" value="${r.id}" ${i?"checked":""}>
          ${r.name}
        </label>
      `}),e+='</div><div class="ep-selected-count"><span id="space-count">'+t.spaceCategories.length+"</span> selected</div></div>",e}function z(){let e='<div class="ep-category-section"><div style="font-weight:600;margin-bottom:12px;">Select Supplier Categories</div><div class="ep-category-grid">';return y.supplierCategories.forEach(r=>{const i=t.supplierCategories.includes(r.id);e+=`
        <label class="ep-category-item ${i?"selected":""}" data-id="${r.id}">
          <input type="checkbox" value="${r.id}" ${i?"checked":""}>
          ${r.name}
        </label>
      `}),e+='</div><div class="ep-selected-count"><span id="supplier-count">'+t.supplierCategories.length+"</span> selected</div></div>",e}function ye(e){const r=y.subDirectories.find(i=>i.id===e);return r?r.name:e}function ve(){let e='<div class="ep-category-selector">';return e+='<div class="ep-parent-categories">',y.directories.forEach(r=>{e+=`<button type="button" class="ep-parent-btn" data-parent="${r.id}">${r.name}</button>`}),e+="</div>",y.directories.forEach(r=>{const i=y.subDirectories.filter(s=>s.directory_id===r.id);e+=`<div class="ep-child-categories" data-parent="${r.id}">`,i.forEach(s=>{const o=t.chosenDirectories.includes(s.id);e+=`<button type="button" class="ep-child-btn ${o?"selected":""}" data-id="${s.id}">${s.name}</button>`}),e+="</div>"}),e+=`
      <div class="ep-selected-categories" id="ep-selected-section" style="${t.chosenDirectories.length?"":"display: none;"}">
        <h5>Selected Categories</h5>
        <div class="ep-selected-list" id="ep-selected-list"></div>
      </div>
    </div>`,e}function xe(){return`
      <div class="ep-section">
        <h3 class="ep-section-title">External Links</h3>
        <p class="ep-section-description">Add your website and social media links. All fields are optional.</p>

        <div class="ep-links-grid">
          <div class="ep-link-field">
            <span class="ep-link-label">Website</span>
            <input type="url" class="ep-form-input" id="ep-website" value="${f(t.website)}" placeholder="https://yourwebsite.com">
          </div>
          <div class="ep-link-field">
            <span class="ep-link-label">Instagram</span>
            <input type="url" class="ep-form-input" id="ep-instagram" value="${f(t.instagram)}" placeholder="https://instagram.com/username">
          </div>
          <div class="ep-link-field">
            <span class="ep-link-label">Facebook</span>
            <input type="url" class="ep-form-input" id="ep-facebook" value="${f(t.facebook)}" placeholder="https://facebook.com/page">
          </div>
          <div class="ep-link-field">
            <span class="ep-link-label">LinkedIn</span>
            <input type="url" class="ep-form-input" id="ep-linkedin" value="${f(t.linkedin)}" placeholder="https://linkedin.com/in/username">
          </div>
          <div class="ep-link-field">
            <span class="ep-link-label">TikTok</span>
            <input type="url" class="ep-form-input" id="ep-tiktok" value="${f(t.tiktok)}" placeholder="https://tiktok.com/@username">
          </div>
          <div class="ep-link-field">
            <span class="ep-link-label">YouTube</span>
            <input type="url" class="ep-form-input" id="ep-youtube" value="${f(t.youtube)}" placeholder="https://youtube.com/channel">
          </div>
        </div>
      </div>
    `}function we(e,r,i){const s=e.querySelector("#ep-error-banner"),o=e.querySelector("#ep-success-banner"),n=e.querySelector("#ep-save-btn");ke(e),r&&Ce(e),Ee(e,i),Le(e),$e(e,s),n.addEventListener("click",async()=>{if(s.style.display="none",o.style.display="none",!t.firstName.trim()){g(s,"Please enter your first name");return}if(!t.lastName.trim()){g(s,"Please enter your last name");return}if(!t.profileImageUrl){g(s,"Please upload a profile image");return}if(!t.featureImageUrl){g(s,"Please upload a feature image");return}if(!t.suburb){g(s,"Please select your location");return}if(!t.bio.trim()){g(s,"Please enter a bio");return}if(t.bio.trim().length<20){g(s,"Please enter at least 20 characters for your bio");return}if(r&&!t.businessName.trim()){g(s,"Please enter your business name");return}if(i){if(!t.spaceOrSupplier){g(s,"Please select whether you are a Creative Space or Supplier");return}if((t.spaceOrSupplier==="space"?t.spaceCategories.length:t.supplierCategories.length)===0){g(s,"Please select at least one category");return}}else if(t.chosenDirectories.length===0){g(s,"Please select at least one category");return}const a=oe();if(a.length>0){a.forEach(({platform:l,error:c})=>{const p=e.querySelector(`#ep-${l}`),d=p.closest(".ep-link-field");let u=d.querySelector(".ep-field-error");u||(u=document.createElement("div"),u.className="ep-field-error",d.appendChild(u)),p.classList.add("error"),u.textContent=c}),g(s,"Please fix the highlighted fields before saving");return}n.disabled=!0,n.textContent="Saving...";try{await ce(),await ue("profile_update"),o.textContent="Profile updated successfully!",o.style.display="block",o.scrollIntoView({behavior:"smooth",block:"center"}),n.textContent="Save Changes",n.disabled=!1}catch(l){console.error("Save error:",l);let c="An error occurred while saving. Please try again.";l.message==="STORAGE_QUOTA"?c="Unable to upload images - storage limit reached. Please contact support.":l.message==="PROFILE_IMAGE_UPLOAD"?c="Failed to upload profile image. Please try a smaller image or try again.":l.message==="FEATURE_IMAGE_UPLOAD"?c="Failed to upload feature image. Please try a smaller image or try again.":l.message==="DATABASE_SAVE"&&(c="Failed to save profile data. Please try again."),g(s,c),n.textContent="Save Changes",n.disabled=!1}})}function ke(e){const r=e.querySelector("#ep-first-name"),i=e.querySelector("#ep-last-name"),s=e.querySelector("#ep-bio"),o=e.querySelector("#ep-bio-count"),n=e.querySelector("#ep-suburb-select");r.addEventListener("input",()=>{t.firstName=r.value}),i.addEventListener("input",()=>{t.lastName=i.value}),s.addEventListener("input",()=>{t.bio=s.value,o.textContent=s.value.length}),n.addEventListener("change",()=>{const a=n.options[n.selectedIndex];a.value?t.suburb={id:a.value,name:a.text.split(",")[0].trim()}:t.suburb=null}),Se(e)}function Se(e){const r=e.querySelector("#profile-upload"),i=e.querySelector("#feature-upload");function s(){t.profileImageUrl?(r.innerHTML=`
          <img src="${t.profileImageUrl}" class="ep-image-preview profile" alt="Profile preview">
          <button type="button" class="ep-image-remove" data-remove="profile">&times;</button>
        `,r.classList.add("has-image")):(r.innerHTML=`
          <input type="file" accept="image/*" id="profile-file-input">
          <div class="ep-image-upload-text">
            <strong>Click to upload</strong><br>
            Square image recommended
          </div>
        `,r.classList.remove("has-image"),r.querySelector("#profile-file-input").addEventListener("change",n))}function o(){t.featureImageUrl?(i.innerHTML=`
          <img src="${t.featureImageUrl}" class="ep-image-preview" alt="Feature preview">
          <button type="button" class="ep-image-remove" data-remove="feature">&times;</button>
        `,i.classList.add("has-image")):(i.innerHTML=`
          <input type="file" accept="image/*" id="feature-file-input">
          <div class="ep-image-upload-text">
            <strong>Click to upload</strong><br>
            Landscape image recommended
          </div>
        `,i.classList.remove("has-image"),i.querySelector("#feature-file-input").addEventListener("change",a))}function n(p){const d=p.target.files[0];d&&(t.profileImageFile=d,t.profileImageUrl=URL.createObjectURL(d),s())}function a(p){const d=p.target.files[0];d&&(t.featureImageFile=d,t.featureImageUrl=URL.createObjectURL(d),o())}const l=r.querySelector("#profile-file-input"),c=i.querySelector("#feature-file-input");l&&l.addEventListener("change",n),c&&c.addEventListener("change",a),r.addEventListener("click",p=>{p.target.dataset.remove==="profile"&&(p.stopPropagation(),t.profileImageUrl="",t.profileImageFile=null,s())}),i.addEventListener("click",p=>{p.target.dataset.remove==="feature"&&(p.stopPropagation(),t.featureImageUrl="",t.featureImageFile=null,o())})}function Ce(e){const r=e.querySelector("#ep-business-name"),i=e.querySelector("#ep-address"),s=e.querySelector("#ep-display-address"),o=e.querySelector("#ep-display-hours");r&&r.addEventListener("input",()=>{t.businessName=r.value}),i&&i.addEventListener("input",()=>{t.businessAddress=i.value}),s&&s.addEventListener("change",()=>{t.displayAddress=s.checked}),o&&o.addEventListener("change",()=>{t.displayOpeningHours=o.checked}),A.forEach(n=>{const a=e.querySelector(`#ep-hours-${n.toLowerCase()}`);a&&a.addEventListener("input",()=>{t.openingHours[n.toLowerCase()]=a.value})})}function Ee(e,r){if(r){const i=e.querySelector("#radio-space"),s=e.querySelector("#radio-supplier"),o=e.querySelector("#space-supplier-categories");i&&i.addEventListener("click",()=>{t.spaceOrSupplier="space",t.supplierCategories=[],i.classList.add("selected"),s.classList.remove("selected"),o.innerHTML=F(),o.style.display="block",L(e,"spaceCategories","space-count")}),s&&s.addEventListener("click",()=>{t.spaceOrSupplier="supplier",t.spaceCategories=[],s.classList.add("selected"),i.classList.remove("selected"),o.innerHTML=z(),o.style.display="block",L(e,"supplierCategories","supplier-count")}),t.spaceOrSupplier==="space"?L(e,"spaceCategories","space-count"):t.spaceOrSupplier==="supplier"&&L(e,"supplierCategories","supplier-count")}else _e(e)}function _e(e){const r=e.querySelectorAll(".ep-parent-btn"),i=e.querySelectorAll(".ep-child-categories"),s=e.querySelector("#ep-selected-list"),o=e.querySelector("#ep-selected-section");function n(){!s||!o||(s.innerHTML=t.chosenDirectories.map(a=>`<span class="ep-selected-tag">${ye(a)}<button type="button" data-id="${a}">&times;</button></span>`).join(""),o.style.display=t.chosenDirectories.length?"":"none",e.querySelectorAll(".ep-child-btn").forEach(a=>{const l=a.dataset.id;a.classList.toggle("selected",t.chosenDirectories.includes(l))}))}n(),r.forEach(a=>{a.addEventListener("click",()=>{const l=a.dataset.parent,c=a.classList.contains("active");r.forEach(p=>p.classList.remove("active")),i.forEach(p=>p.classList.remove("visible")),c||(a.classList.add("active"),e.querySelector(`.ep-child-categories[data-parent="${l}"]`).classList.add("visible"))})}),e.querySelectorAll(".ep-child-btn").forEach(a=>{a.addEventListener("click",()=>{const l=a.dataset.id,c=t.chosenDirectories.indexOf(l);c===-1?t.chosenDirectories.push(l):t.chosenDirectories.splice(c,1),n()})}),s&&s.addEventListener("click",a=>{if(a.target.tagName==="BUTTON"){const l=a.target.dataset.id,c=t.chosenDirectories.indexOf(l);c!==-1&&(t.chosenDirectories.splice(c,1),n())}})}function L(e,r,i){e.querySelectorAll(".ep-category-item").forEach(s=>{s.addEventListener("click",o=>{o.preventDefault();const n=s.dataset.id;if(!n)return;const a=t[r].indexOf(n);a===-1?(t[r].push(n),s.classList.add("selected")):(t[r].splice(a,1),s.classList.remove("selected"));const l=e.querySelector("#"+i);l&&(l.textContent=t[r].length)})})}function Le(e){["website","instagram","facebook","linkedin","tiktok","youtube"].forEach(i=>{const s=e.querySelector(`#ep-${i}`);if(!s)return;const o=s.closest(".ep-link-field");let n=o.querySelector(".ep-field-error");n||(n=document.createElement("div"),n.className="ep-field-error",n.style.cssText="grid-column: 2;",o.appendChild(n)),s.addEventListener("input",()=>{t[i]=s.value,s.classList.remove("error"),n.textContent=""}),s.addEventListener("blur",()=>{const a=s.value.trim();if(!a){s.classList.remove("error"),n.textContent="";return}const l=q(a,i);l.valid?(l.url!==a&&(s.value=l.url,t[i]=l.url),s.classList.remove("error"),n.textContent=""):(s.classList.add("error"),n.textContent=l.error)})})}function $e(e,r){const i=e.querySelector("#ep-manage-membership-btn");i&&i.addEventListener("click",async()=>{i.disabled=!0;const s=i.textContent;i.textContent="Opening billing portal...";try{await window.$memberstackDom.launchStripeCustomerPortal()}catch(o){console.error("Error launching Stripe customer portal:",o),g(r,"Could not open the billing portal right now. Please try again, or contact hello@mtnsmade.com.au for help changing your membership type.")}finally{i.disabled=!1,i.textContent=s}})}function g(e,r){e.textContent=r,e.style.display="block",e.scrollIntoView({behavior:"smooth",block:"center"})}function Ie(e){e.innerHTML=`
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
    `}function Ae(e,r){e.innerHTML=`
      <div class="ep-container">
        <div class="ep-form">
          <div class="ep-error-banner" style="display: block;">${r}</div>
        </div>
      </div>
    `}async function B(){const e=document.querySelector(".all-types-profile-edit")||document.querySelector(".supabase-edit-profile-container");if(!e){console.warn("Could not find edit profile container");return}const r=document.createElement("style");r.textContent=K,document.head.appendChild(r),e.innerHTML='<div class="ep-loading">Loading your profile...</div>';try{await ee(),b=window.supabase.createClient(k,v);const{data:i}=await window.$memberstackDom.getCurrentMember();if(!i){Ie(e);return}if(m=i,await ae(),await ne(),await le(i.id),me(e),window.location.hash){const s=document.querySelector(window.location.hash);s&&s.scrollIntoView({behavior:"smooth",block:"start"})}}catch(i){console.error("Init error:",i),Ae(e,"Error loading profile. Please refresh the page.")}}document.readyState==="loading"?document.addEventListener("DOMContentLoaded",B):B()})();
