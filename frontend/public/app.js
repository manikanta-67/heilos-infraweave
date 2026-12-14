/* HEILOS InfraWeave local-first browser application. No network requests or external dependencies. */
import { classify, calculatePriority, findDuplicateCandidates } from './algorithms.mjs';

(() => {
  'use strict';
  const STORAGE_KEY = 'civicgrid.workspace.v1';
  const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
  const MAX_PHOTOS = 3;
  const CATEGORIES = [
    'Road damage','Potholes','Garbage accumulation','Drainage problems','Water leakage','Flooding',
    'Broken streetlights','Damaged footpaths','Accessibility obstacles','Fallen trees','Damaged public property',
    'Traffic signal failures','Public toilet maintenance','General infrastructure'
  ];
  const STATUS = ['Reported','Under Review','Assigned','In Progress','Awaiting Verification','Resolved'];
  const DEPT_DEFAULTS = [];
  const WORDS = {
    'Potholes': ['pothole','potholes','road hole','గుంత','గుంతలు','सड़क का गड्ढा','गड्ढा','गड्ढे'],
    'Road damage': ['road damage','broken road','cracked road','damaged road','రోడ్డు దెబ్బ','రోడ్డు పాడై','सड़क क्षतिग्रस्त','टूटी सड़क'],
    'Garbage accumulation': ['garbage','trash','waste pile','rubbish','చెత్త','కుప్ప','कचरा','कूड़ा'],
    'Drainage problems': ['drain','drainage','blocked sewer','sewage','కాలువ','డ్రైనేజీ','नाली','जल निकासी'],
    'Water leakage': ['water leak','leaking pipe','pipe burst','నీటి లీక్','నీరు కార','पानी का रिसाव','पाइप लीक'],
    'Flooding': ['flood','waterlogging','water logging','ముంపు','నీరు నిలిచ','जलभराव','बाढ़'],
    'Broken streetlights': ['streetlight','street light','lamp post','dark road','వీధి దీప','లైట్ పనిచేయ','स्ट्रीट लाइट','बत्ती खराब'],
    'Damaged footpaths': ['footpath','sidewalk','pavement','వాకింగ్ మార్గం','ఫుట్‌పాత్','फुटपाथ','फुटपाथ टूटा'],
    'Accessibility obstacles': ['wheelchair','accessible','accessibility','ramp blocked','వీల్‌చైర్','అందుబాటు','दिव्यांग','व्हीलचेयर'],
    'Fallen trees': ['fallen tree','tree fallen','uprooted tree','చెట్టు పడ','చెట్లు పడ','पेड़ गिरा','गिरा हुआ पेड़'],
    'Damaged public property': ['public property','bench broken','park equipment','పబ్లిక్ ఆస్తి','పార్క్ పరికరం','सार्वजनिक संपत्ति'],
    'Traffic signal failures': ['traffic signal','signal not working','traffic light','ట్రాఫిక్ సిగ్నల్','సిగ్నల్ పనిచేయ','ट्रैफिक सिग्नल','लाइट खराब'],
    'Public toilet maintenance': ['public toilet','restroom','toilet maintenance','పబ్లిక్ టాయిలెట్','మరుగుదొడ్డి','सार्वजनिक शौचालय','सार्वजनिक टॉयलेट'],
  };
  const PRIORITY_COLORS = {Critical:'#ed7777',High:'#edaa66',Medium:'#e8cb70',Low:'#6ac9a0'};
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const nowISO = () => new Date().toISOString();
  const uid = prefix => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,7)}`.toUpperCase();
  const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const emptyWorkspace = () => ({schemaVersion:1, app:'HEILOS InfraWeave', createdAt:nowISO(), updatedAt:nowISO(), reports:[], assets:[], departments:DEPT_DEFAULTS.map(x=>({...x})), workOrders:[], settings:{theme:'dark'}, auditLog:[]});
  let workspace = loadWorkspace();
  let pendingPhotos = [];
  let selectedLocation = null;
  let warnedNearQuota = false;

  function loadWorkspace() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return emptyWorkspace();
      const parsed = JSON.parse(raw);
      const checked = validateWorkspace(parsed);
      return checked;
    } catch (error) {
      console.error('HEILOS InfraWeave storage load error', error);
      return emptyWorkspace();
    }
  }
  function validateWorkspace(value) {
    if (!value || value.app !== 'HEILOS InfraWeave' || value.schemaVersion !== 1 || !Array.isArray(value.reports) || !Array.isArray(value.assets) || !Array.isArray(value.departments) || !Array.isArray(value.workOrders)) throw new Error('This file is not a supported HEILOS InfraWeave v1 workspace.');
    return { ...emptyWorkspace(), ...value, settings:{...emptyWorkspace().settings,...(value.settings||{})}, auditLog:Array.isArray(value.auditLog)?value.auditLog:[] };
  }
  function persist(action='workspace updated') {
    const previous = workspace.updatedAt;
    workspace.updatedAt = nowISO();
    try {
      const payload = JSON.stringify(workspace);
      const estimatedBytes = payload.length * 2;
      if (estimatedBytes > 3.5 * 1024 * 1024 && !warnedNearQuota) { warnedNearQuota = true; toast('Workspace storage is approaching a common browser limit. Export a backup or remove unused photos before adding more data.'); }
      localStorage.setItem(STORAGE_KEY, payload);
      if (action) {
        workspace.auditLog = [...workspace.auditLog.slice(-99), {at:nowISO(),action}];
        // Persist the audit entry too; tolerate quota failure from the second write.
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace)); } catch (_) {}
      }
      updateSidebarCount(); return true;
    } catch (error) {
      workspace.updatedAt = previous;
      toast('Browser storage is full or unavailable. Export a backup, remove large photos, or free browser storage before saving.', true);
      console.error('HEILOS InfraWeave storage write failed', error);
      return false;
    }
  }
  function toast(message, error=false) {
    const node=document.createElement('div'); node.className=`toast${error?' error':''}`; node.textContent=message; $('#toast-region').append(node); setTimeout(()=>node.remove(),4500);
  }
  function updateSidebarCount(){ const n=workspace.reports.length+workspace.assets.length+workspace.departments.length+workspace.workOrders.length; $('#sidebar-record-count').textContent=`${n} records stored`; }
  function daysOld(iso, ref=new Date()) { const t=Date.parse(iso); return Number.isFinite(t)?Math.max(0,(ref.getTime()-t)/86400000):0; }
  const scoreReport = calculatePriority;
  const findDuplicates = (candidate, excludeId=null) => findDuplicateCandidates(candidate, workspace.reports, excludeId);
  function formatDate(iso){if(!iso)return '—';const d=new Date(iso);return Number.isNaN(d.getTime())?'—':d.toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});}
  function formatScore(report){const p=scoreReport(report, new Date());return `<span class="pill ${p.classification.toLowerCase()}">${p.score} · ${p.classification}</span>`;}
  function badgeStatus(status){return `<span class="pill status ${status==='Resolved'?'resolved':''}">${escapeHTML(status||'Reported')}</span>`;}
  function emptyState(title,description,action=''){return `<div class="empty-state"><div class="empty-symbol">◇</div><strong>${escapeHTML(title)}</strong>${escapeHTML(description)}${action?`<div style="margin-top:13px">${action}</div>`:''}</div>`;}
  function showPage(page){
    if(!$('#page-'+page))page='overview';
    $$('.page').forEach(p=>p.classList.toggle('active',p.id==='page-'+page));
    $$('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.page===page));
    $('#page-crumb').textContent=$(`.nav-item[data-page="${page}"]`)?.textContent.trim()||'Overview';
    $('#sidebar').classList.remove('open');
    renderPage(page);
    history.replaceState(null,'','#'+page);
  }
  function renderPage(page){
    const actions={overview:renderOverview,reporting:populateFormOptions,reports:renderReports,intelligence:renderIntelligence,map:renderMap,assets:renderAssets,departments:renderDepartments,workorders:renderWorkOrders,verification:renderVerification,neighborhoods:renderNeighborhoods,priority:renderPriority,trends:renderTrends,data:renderData,settings:renderSettings};
    actions[page]?.();
  }
  function renderAll(){renderOverview();renderReports();renderIntelligence();renderMap();renderAssets();renderDepartments();renderWorkOrders();renderVerification();renderNeighborhoods();renderPriority();renderTrends();renderData();renderSettings();updateSidebarCount();}
  function renderOverview(){
    const demo=String(workspace.sourceLabel||'').toLowerCase().includes('synthetic');$('#dataset-warning').hidden=!demo;
    const open=workspace.reports.filter(r=>r.status!=='Resolved'), resolved=workspace.reports.length-open.length, overdue=workspace.workOrders.filter(w=>!['Completed','Cancelled'].includes(w.status)&&w.targetDate&&new Date(w.targetDate)<new Date()).length, critical=open.filter(r=>scoreReport(r,new Date()).classification==='Critical').length;
    const stats=[['Total reports',workspace.reports.length,'▤','All recorded observations','#64a5e8'],['Open issues',open.length,'◷','Not yet verified as resolved','#edbb66'],['Verified resolved',resolved,'✓','Resolution recorded','#71d4a8'],['Critical priority',critical,'⚑','Open reports rated critical','#ed7b7b']];
    $('#overview-stats').innerHTML=stats.map(([label,value,icon,caption,color])=>`<div class="stat-card" style="--accent:${color};--glow:${color}"><div class="stat-top"><span>${label}</span><span class="stat-icon">${icon}</span></div><div class="stat-value">${value}</div><div class="stat-caption">${caption}</div></div>`).join('');
    const counts=CATEGORIES.map(c=>[c,workspace.reports.filter(r=>r.category===c).length]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,7); const max=Math.max(1,...counts.map(x=>x[1]));
    $('#category-chart').innerHTML=counts.length?counts.map(([name,n])=>`<div class="chart-row"><span>${escapeHTML(name)}</span><div class="chart-track"><div class="chart-fill" style="width:${n/max*100}%"></div></div><span class="chart-number">${n}</span></div>`).join(''):emptyState('No category activity yet','Create reports to populate category analytics.');
    const pcounts=['Critical','High','Medium','Low'].map(c=>[c,open.filter(r=>scoreReport(r,new Date()).classification===c).length]);
    $('#priority-chart').innerHTML=pcounts.map(([c,n])=>`<div class="priority-row"><i class="priority-dot" style="--c:${PRIORITY_COLORS[c]}"></i><span>${c}</span><b>${n}</b></div>`).join('')||emptyState('No priority data','Create a report to begin.');
    const recent=[...workspace.reports].sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,5);
    $('#recent-reports').innerHTML=recent.length?tableHTML(['Report','Category','Priority','Status','Date'],recent.map(r=>[`<span class="row-title">${escapeHTML(r.title)}</span><span class="row-sub">${escapeHTML(r.id)}</span>`,escapeHTML(r.category),formatScore(r),badgeStatus(r.status),formatDate(r.createdAt)]),true):emptyState('No reports recorded','Your latest observations will appear here.','<button class="btn btn-secondary" data-go="reporting">Create first report</button>');
    const size=new Blob([JSON.stringify(workspace)]).size; $('#storage-health').innerHTML=`<div class="data-action"><div class="data-icon">◫</div><div><strong>${formatBytes(size)}</strong><p>Estimated workspace JSON size</p></div></div><div class="chart-track"><div class="chart-fill" style="width:${Math.min(100,size/4e6*100)}%"></div></div><p class="muted small" style="margin-top:9px">Browser limits vary. Keep regular JSON backups, especially when storing photos.</p>`;
  }
  function tableHTML(headers,rows,withActions=false){
    if(!rows.length)return emptyState('Nothing to display','No records match the current selection.');
    return `<div class="table-wrap"><table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}${withActions?'<th></th>':''}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(cell=>`<td>${cell}</td>`).join('')}${withActions?`<td><button class="table-action" data-open-report="${escapeHTML(stripId(row[0]))}">View</button></td>`:''}</tr>`).join('')}</tbody></table></div>`;
  }
  function stripId(html){const m=String(html).match(/>([^<]+)<\/span><span class="row-sub">([^<]+)/);return m?m[2]:'';}
  function renderReports(){
    const search=($('#report-search')?.value||'').toLowerCase(), status=$('#report-status-filter')?.value||'', cat=$('#report-category-filter')?.value||'', sort=$('#report-sort')?.value||'newest';
    let rows=workspace.reports.filter(r=>(!status||r.status===status)&&(!cat||r.category===cat)&&(!search||[r.title,r.id,r.description,r.location,r.ward,r.neighborhood].join(' ').toLowerCase().includes(search)));
    rows.sort((a,b)=>sort==='priority'?scoreReport(b,new Date()).score-scoreReport(a,new Date()).score:sort==='oldest'?a.createdAt.localeCompare(b.createdAt):b.createdAt.localeCompare(a.createdAt));
    $('#reports-table').innerHTML=tableHTML(['Report','Category','Priority','Status','Ward / area','Created'],rows.map(r=>[`<span class="row-title">${escapeHTML(r.title)}</span><span class="row-sub">${escapeHTML(r.id)}</span>`,escapeHTML(r.category),formatScore(r),badgeStatus(r.status),escapeHTML(r.ward||r.neighborhood||'—'),formatDate(r.createdAt)]));
    $('#reports-table').querySelectorAll('[data-open-report]').forEach(btn=>btn.addEventListener('click',()=>openReport(btn.dataset.openReport)));
    // Attach row-level view actions for the table's reports.
    $('#reports-table').querySelectorAll('tbody tr').forEach((tr,i)=>{tr.style.cursor='pointer';tr.addEventListener('click',()=>openReport(rows[i].id));});
    populateFormOptions();
  }
  function populateFormOptions(){
    const select=$('#report-category'); if(select){const v=select.value;select.innerHTML='<option value="">Select a category</option>'+CATEGORIES.map(c=>`<option>${escapeHTML(c)}</option>`).join('');if(v)select.value=v;}
    const filter=$('#report-category-filter');if(filter){const v=filter.value;filter.innerHTML='<option value="">All categories</option>'+CATEGORIES.map(c=>`<option>${escapeHTML(c)}</option>`).join('');if(v)filter.value=v;}
    const asset=$('#report-asset');if(asset){const v=asset.value;asset.innerHTML='<option value="">No linked asset</option>'+workspace.assets.map(a=>`<option value="${escapeHTML(a.id)}">${escapeHTML(a.name)} · ${escapeHTML(a.category)}</option>`).join('');if(v)asset.value=v;}
    const deptOptions=workspace.departments.map(d=>`<option value="${escapeHTML(d.id)}">${escapeHTML(d.name)}</option>`).join('');
    return deptOptions;
  }
  function startNewReport(){resetReportForm();showPage('reporting');}
  function resetReportForm(){ $('#report-form').reset();$('#edit-report-id').value='';$('#report-severity').value='3';$('#affected-population').value='0';$('#classification-result').textContent='';pendingPhotos=[];renderPhotoPreview();$('#report-form').querySelector('button[type="submit"]').textContent='Save civic report →';populateFormOptions(); }
  async function compressImage(file){
    if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw new Error('Only JPEG, PNG, and WebP images are allowed.');
    if(file.size>MAX_PHOTO_BYTES)throw new Error('Each image must be 8 MB or smaller before compression.');
    const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('Could not read image.'));reader.readAsDataURL(file);});
    const image=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('Invalid image file.'));img.src=data;});
    const max=1400, scale=Math.min(1,max/Math.max(image.width,image.height)), canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
    const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0,canvas.width,canvas.height);const compressed=canvas.toDataURL('image/jpeg',.78);
    return {id:uid('IMG'),name:file.name.slice(0,100),mime:'image/jpeg',data:compressed,width:canvas.width,height:canvas.height,size:Math.round(compressed.length*.75),createdAt:nowISO()};
  }
  function renderPhotoPreview(){ $('#photo-preview').innerHTML=pendingPhotos.map((p,i)=>`<div class="photo-thumb"><img src="${p.data}" alt="Evidence preview ${i+1}" /><button type="button" data-remove-photo="${i}" aria-label="Remove photo">×</button></div>`).join('');$$('[data-remove-photo]').forEach(b=>b.addEventListener('click',()=>{pendingPhotos.splice(Number(b.dataset.removePhoto),1);renderPhotoPreview();})); }
  function formCandidate(){return {title:$('#report-title').value.trim(),description:$('#report-description').value.trim(),category:$('#report-category').value,severity:Number($('#report-severity').value),impact:{safety:Number($('#impact-safety').value),health:Number($('#impact-health').value),accessibility:Number($('#impact-accessibility').value),environment:Number($('#impact-environment').value)},affectedPopulation:Number($('#affected-population').value)||0,ward:$('#report-ward').value.trim(),neighborhood:$('#report-neighborhood').value.trim(),location:$('#report-location').value.trim(),lat:$('#report-lat').value===''?null:Number($('#report-lat').value),lng:$('#report-lng').value===''?null:Number($('#report-lng').value),assetId:$('#report-asset').value};}
  function checkCandidate(c){if(!c.title||!c.description||!c.category)return 'Enter a title, description, and category.';if(!CATEGORIES.includes(c.category))return 'Choose a valid category.';if(!Number.isFinite(c.severity)||c.severity<1||c.severity>5)return 'Severity must be between 1 and 5.';if(!Number.isFinite(c.affectedPopulation)||c.affectedPopulation<0||c.affectedPopulation>1000000)return 'Affected population must be between 0 and 1,000,000.';if(c.lat!==null&&(!Number.isFinite(c.lat)||c.lat< -90||c.lat>90))return 'Latitude must be between -90 and 90.';if(c.lng!==null&&(!Number.isFinite(c.lng)||c.lng< -180||c.lng>180))return 'Longitude must be between -180 and 180.';if((c.lat===null)!==(c.lng===null))return 'Enter both latitude and longitude, or leave both blank.';return '';}
  function saveReport(event){
    event.preventDefault();const c=formCandidate(),err=checkCandidate(c);if(err){toast(err,true);return;}
    const editId=$('#edit-report-id').value, existing=workspace.reports.find(r=>r.id===editId);
    const candidate={...c,createdAt:existing?.createdAt||nowISO(),status:existing?.status||'Reported',recurrenceCount:existing?.recurrenceCount||0,maintenanceHistory:existing?.maintenanceHistory||[],evidence:[...(existing?.evidence||[]).filter(p=>!pendingPhotos.some(np=>np.id===p.id)),...pendingPhotos],resolutionDetails:existing?.resolutionDetails||'',verificationNotes:existing?.verificationNotes||'',departmentId:existing?.departmentId||''};
    const dups=findDuplicates(candidate,editId);
    if(dups.length&&!existing){openDuplicateConfirm(candidate,dups);return;}
    commitReport(candidate,editId);
  }
  function openDuplicateConfirm(candidate,dups){
    modal('Possible duplicate observations',`<p class="modal-body">HEILOS InfraWeave found ${dups.length} possible related report(s). Review before saving. Reports are never automatically merged or discarded.</p><div class="modal-body">${dups.slice(0,5).map(d=>`<div class="detail-box" style="margin:8px 0"><strong>${escapeHTML(d.report.title)}</strong><p class="muted small">${escapeHTML(d.report.id)} · ${escapeHTML(d.report.category)} · Match ${Math.round(d.probability*100)}% · ${d.distanceKm===null?'Area/text match':`${(d.distanceKm*1000).toFixed(0)} m away`}</p></div>`).join('')}</div><div class="modal-actions"><button class="btn btn-secondary" id="dup-cancel">Review form</button><button class="btn btn-primary" id="dup-save">Save as separate observation</button></div>`);
    $('#dup-cancel').onclick=closeModal;$('#dup-save').onclick=()=>{closeModal();commitReport(candidate,null);};
  }
  function commitReport(candidate,editId){
    const snapshot=JSON.parse(JSON.stringify(workspace));
    const id=editId||uid('CGR'), report={...candidate,id};
    if(editId){const i=workspace.reports.findIndex(r=>r.id===editId);if(i<0){toast('The report no longer exists.',true);return;}workspace.reports[i]=report;}
    else workspace.reports.unshift(report);
    if(!persist(editId?'report updated':'report created')){workspace=snapshot;return;}
    pendingPhotos=[];resetReportForm();toast(editId?'Report updated.':'Civic report saved locally.');showPage('reports');
  }
  function openReport(id){
    const r=workspace.reports.find(x=>x.id===id);if(!r)return;
    const p=scoreReport(r,new Date());
    const photos=(r.evidence||[]).map(x=>`<img src="${x.data}" alt="Local evidence" style="width:82px;height:82px;object-fit:cover;border-radius:8px;margin:4px" />`).join('');
    modal(r.title,`<div class="modal-body"><div class="modal-grid"><div class="detail-box"><label>Report ID</label><strong>${escapeHTML(r.id)}</strong></div><div class="detail-box"><label>Priority</label><strong>${p.score} / 100 · ${p.classification}</strong></div><div class="detail-box"><label>Category</label><strong>${escapeHTML(r.category)}</strong></div><div class="detail-box"><label>Status</label><strong>${escapeHTML(r.status)}</strong></div><div class="detail-box"><label>Ward / neighborhood</label><strong>${escapeHTML([r.ward,r.neighborhood].filter(Boolean).join(' · ')||'—')}</strong></div><div class="detail-box"><label>Reported</label><strong>${formatDate(r.createdAt)}</strong></div></div><h3 style="font-size:12px;margin:16px 0 5px">Description</h3><p>${escapeHTML(r.description)}</p><h3 style="font-size:12px;margin:16px 0 5px">Priority explanation</h3><ul>${p.explanation.map(x=>`<li style="margin:4px 0">${escapeHTML(x)}</li>`).join('')}</ul><h3 style="font-size:12px;margin:16px 0 5px">Evidence (${(r.evidence||[]).length})</h3><div>${photos||'<span class="muted">No photos attached.</span>'}</div>${r.maintenanceHistory?.length?`<h3 style="font-size:12px;margin:16px 0 5px">History</h3><ul>${r.maintenanceHistory.map(h=>`<li>${formatDate(h.at)} — ${escapeHTML(h.note)}</li>`).join('')}</ul>`:''}<div class="modal-actions"><button class="btn btn-secondary" id="edit-this-report">Edit report</button><button class="btn btn-secondary" id="create-workorder-from-report">Create work order</button><button class="btn btn-danger" id="delete-this-report">Delete report</button></div></div>`);
    $('#edit-this-report').onclick=()=>{closeModal();editReport(id);};$('#create-workorder-from-report').onclick=()=>{closeModal();createWorkOrder(id);};$('#delete-this-report').onclick=()=>{if(confirm('Delete this report and its evidence from this browser? This cannot be undone.')){workspace.reports=workspace.reports.filter(x=>x.id!==id);workspace.workOrders=workspace.workOrders.filter(w=>w.reportId!==id);persist('report deleted');closeModal();renderAll();toast('Report deleted.');}};
  }
  function editReport(id){const r=workspace.reports.find(x=>x.id===id);if(!r)return;showPage('reporting');populateFormOptions();$('#edit-report-id').value=id;$('#report-title').value=r.title;$('#report-description').value=r.description;$('#report-category').value=r.category;$('#report-severity').value=String(r.severity);$('#impact-safety').value=String(r.impact?.safety||0);$('#impact-health').value=String(r.impact?.health||0);$('#impact-accessibility').value=String(r.impact?.accessibility||0);$('#impact-environment').value=String(r.impact?.environment||0);$('#affected-population').value=String(r.affectedPopulation||0);$('#report-ward').value=r.ward||'';$('#report-neighborhood').value=r.neighborhood||'';$('#report-location').value=r.location||'';$('#report-lat').value=r.lat??'';$('#report-lng').value=r.lng??'';$('#report-asset').value=r.assetId||'';pendingPhotos=[...(r.evidence||[])];renderPhotoPreview();$('#report-form').querySelector('button[type="submit"]').textContent='Update civic report →';}
  function renderIntelligence(){
    const allDups=workspace.reports.flatMap(r=>findDuplicates(r,r.id).filter(d=>d.report.id>r.id).map(d=>({a:r,b:d.report,p:d.probability,distance:d.distanceKm}))).slice(0,20);
    $('#duplicate-list').innerHTML=allDups.length?allDups.map(d=>`<div class="recommendation"><strong>${escapeHTML(d.a.title)} ↔ ${escapeHTML(d.b.title)}</strong><span class="muted">${Math.round(d.p*100)}% match · ${d.distance===null?'Area / text similarity':`${Math.round(d.distance*1000)} m apart`}</span></div>`).join(''):emptyState('No duplicate candidates','Potential matches appear here when reports share category, location, or similar wording.');
  }
  function runClassificationUI(text,outputSelector){const result=classify(text);$(outputSelector).innerHTML=result.status==='matched'?`<div class="notice info-notice" style="margin-top:12px"><span>⌘</span><div><strong>${result.ambiguous?'Multiple possible categories':'Suggested category'} · ${result.language.toUpperCase()}</strong><p>${escapeHTML(result.explanation)}</p><p style="margin-top:5px">${result.candidates.map(c=>`${escapeHTML(c.category)} (${c.matches.map(escapeHTML).join(', ')})`).join(' · ')}</p></div></div>`:`<p class="muted small">${escapeHTML(result.explanation)} Language detected: ${result.language.toUpperCase()}.</p>`;return result;}
  function renderMap(){
    const filter=$('#map-priority-filter')?.value||'', ward=$('#map-ward-filter')?.value||'';const wards=[...new Set(workspace.reports.map(r=>r.ward).filter(Boolean))].sort();const wf=$('#map-ward-filter');if(wf){const previous=wf.value;wf.innerHTML='<option value="">All wards</option>'+wards.map(w=>`<option>${escapeHTML(w)}</option>`).join('');wf.value=wards.includes(previous)?previous:'';}
    let reports=workspace.reports.filter(r=>Number.isFinite(Number(r.lat))&&Number.isFinite(Number(r.lng))&&r.lat!==null&&r.lng!==null);reports=reports.filter(r=>(!filter||scoreReport(r,new Date()).classification===filter)&&(!ward||r.ward===ward));
    if(!reports.length){$('#coordinate-map').innerHTML=`<div class="empty-state" style="padding-top:150px"><div class="empty-symbol">⌖</div><strong>No mapped reports yet</strong>Enter latitude and longitude on reports to plot local markers.<br /><small>This is a coordinate plot, not a street basemap.</small></div>`;$('#map-legend').innerHTML='';return;}
    const lats=reports.map(r=>Number(r.lat)),lngs=reports.map(r=>Number(r.lng));let minLat=Math.min(...lats),maxLat=Math.max(...lats),minLng=Math.min(...lngs),maxLng=Math.max(...lngs);if(minLat===maxLat){minLat-=.01;maxLat+=.01;}if(minLng===maxLng){minLng-=.01;maxLng+=.01;}
    const circles=reports.map(r=>{const x=40+(Number(r.lng)-minLng)/(maxLng-minLng)*720,y=370-(Number(r.lat)-minLat)/(maxLat-minLat)*320,p=scoreReport(r,new Date()),c=PRIORITY_COLORS[p.classification];return `<g class="map-point" tabindex="0" role="button" data-map-report="${escapeHTML(r.id)}"><circle cx="${x}" cy="${y}" r="12" fill="${c}" opacity=".18"/><circle cx="${x}" cy="${y}" r="5.5" fill="${c}" stroke="#f2f7f8" stroke-width="1.5"/><title>${escapeHTML(r.title)} · ${p.classification}</title></g>`;}).join('');
    $('#coordinate-map').innerHTML=`<svg viewBox="0 0 800 420" role="img" aria-label="Schematic map showing geocoded reports"><defs><pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="#668498" stroke-opacity=".17" stroke-width="1"/></pattern></defs><rect width="800" height="420" fill="url(#grid)"/><path d="M40 380H760M40 40V380" stroke="#8ba7b8" stroke-opacity=".2" stroke-dasharray="3 7"/><text x="52" y="24" fill="#9bb1bf" font-size="10">LAT ${minLat.toFixed(3)}° to ${maxLat.toFixed(3)}°</text><text x="750" y="405" fill="#9bb1bf" font-size="10" text-anchor="end">LNG ${minLng.toFixed(3)}° to ${maxLng.toFixed(3)}°</text>${circles}</svg>`;
    $$('#coordinate-map [data-map-report]').forEach(el=>el.addEventListener('click',()=>openReport(el.dataset.mapReport)));$('#map-legend').innerHTML=Object.entries(PRIORITY_COLORS).map(([k,c])=>`<span><i style="--c:${c}"></i>${k}</span>`).join('');
  }
  function renderAssets(){const rows=workspace.assets;$('#assets-table').innerHTML=rows.length?tableHTML(['Asset','Type','Ward','Condition','Last inspected','Related reports',''],rows.map(a=>[`<span class="row-title">${escapeHTML(a.name)}</span><span class="row-sub">${escapeHTML(a.id)}</span>`,escapeHTML(a.category),escapeHTML(a.ward||'—'),escapeHTML(a.condition||'Unknown'),formatDate(a.inspectionDate),workspace.reports.filter(r=>r.assetId===a.id).length,`<button class="table-action" data-asset-edit="${escapeHTML(a.id)}">Edit</button> <button class="table-action" data-asset-delete="${escapeHTML(a.id)}">Delete</button>`])):emptyState('No public assets registered','Add roads, streetlights, parks, drainage, and other assets to link related reports.');$$('[data-asset-edit]').forEach(b=>b.onclick=()=>editAsset(b.dataset.assetEdit));$$('[data-asset-delete]').forEach(b=>b.onclick=()=>deleteAsset(b.dataset.assetDelete));}
  function editAsset(id=null){const a=workspace.assets.find(x=>x.id===id)||{};modal(id?'Edit public asset':'Register public asset',`<form id="asset-form" class="modal-body"><label class="field">Asset name <em>*</em><input name="name" required maxlength="100" value="${escapeHTML(a.name||'')}" /></label><div class="modal-grid" style="margin-top:10px"><label class="field">Category<select name="category">${['Road','Bridge','Drainage','Streetlight','Footpath','Park','Public toilet','Bus shelter','Water infrastructure','Community facility'].map(v=>`<option ${a.category===v?'selected':''}>${v}</option>`).join('')}</select></label><label class="field">Ward<input name="ward" value="${escapeHTML(a.ward||'')}" /></label><label class="field">Condition<select name="condition">${['Good','Fair','Poor','Critical','Unknown'].map(v=>`<option ${a.condition===v?'selected':''}>${v}</option>`).join('')}</select></label><label class="field">Inspection date<input name="inspectionDate" type="date" value="${escapeHTML(a.inspectionDate||'')}" /></label><label class="field" style="grid-column:1/-1">Location<input name="location" value="${escapeHTML(a.location||'')}" /></label></div><div class="modal-actions"><button class="btn btn-primary" type="submit">Save asset</button></div></form>`);$('#asset-form').onsubmit=e=>{e.preventDefault();const fd=new FormData(e.target),val=Object.fromEntries(fd);if(id)Object.assign(a,val);else workspace.assets.push({...val,id:uid('AST'),createdAt:nowISO(),maintenanceHistory:[]});if(persist(id?'asset updated':'asset created')){closeModal();renderAssets();populateFormOptions();toast('Asset saved locally.');}};}
  function deleteAsset(id){if(!confirm('Delete this asset? Linked reports will keep their issue records but lose the asset association.'))return;workspace.assets=workspace.assets.filter(a=>a.id!==id);workspace.reports.forEach(r=>{if(r.assetId===id)r.assetId='';});persist('asset deleted');renderAssets();populateFormOptions();toast('Asset deleted.');}
  function renderDepartments(){ $('#departments-grid').innerHTML=workspace.departments.length?workspace.departments.map(d=>`<article class="entity-card"><h3>${escapeHTML(d.name)}</h3><p>${escapeHTML(d.responsibility||'No responsibility note')}</p><div class="entity-card-footer"><span>${workspace.reports.filter(r=>r.departmentId===d.id).length} assigned reports</span><span><button class="table-action" data-dept-edit="${escapeHTML(d.id)}">Edit</button><button class="table-action" data-dept-delete="${escapeHTML(d.id)}">Delete</button></span></div></article>`).join(''):emptyState('No departments added','Create local teams and responsibility areas for maintenance coordination.');$$('[data-dept-edit]').forEach(b=>b.onclick=()=>editDepartment(b.dataset.deptEdit));$$('[data-dept-delete]').forEach(b=>b.onclick=()=>deleteDepartment(b.dataset.deptDelete)); }
  function editDepartment(id=null){const d=workspace.departments.find(x=>x.id===id)||{};modal(id?'Edit department':'Add department',`<form id="dept-form" class="modal-body"><label class="field">Department / team name <em>*</em><input name="name" required value="${escapeHTML(d.name||'')}" /></label><label class="field" style="margin-top:10px">Responsibilities<textarea name="responsibility" rows="3">${escapeHTML(d.responsibility||'')}</textarea></label><div class="modal-actions"><button class="btn btn-primary" type="submit">Save department</button></div></form>`);$('#dept-form').onsubmit=e=>{e.preventDefault();const fd=new FormData(e.target),v=Object.fromEntries(fd);if(id)Object.assign(d,v);else workspace.departments.push({...v,id:uid('DPT')});if(persist('department saved')){closeModal();renderDepartments();toast('Department saved locally.');}};}
  function deleteDepartment(id){if(workspace.reports.some(r=>r.departmentId===id)||workspace.workOrders.some(w=>w.departmentId===id)){toast('This department is linked to reports or work orders. Reassign those records before deletion.',true);return;}if(!confirm('Delete this department?'))return;workspace.departments=workspace.departments.filter(d=>d.id!==id);persist('department deleted');renderDepartments();}
  function createWorkOrder(reportId){const r=workspace.reports.find(x=>x.id===reportId);if(!r)return;const existing=workspace.workOrders.some(w=>w.reportId===reportId&&!['Completed','Cancelled'].includes(w.status));if(existing){toast('An open work order already exists for this report.',true);return;}
    modal('Create local work order',`<form id="workorder-form" class="modal-body"><p>Linked report: <strong>${escapeHTML(r.title)}</strong></p><div class="modal-grid"><label class="field">Assign department<select name="departmentId"><option value="">Unassigned</option>${workspace.departments.map(d=>`<option value="${escapeHTML(d.id)}">${escapeHTML(d.name)}</option>`).join('')}</select></label><label class="field">Target completion date<input type="date" name="targetDate" /></label><label class="field" style="grid-column:1/-1">Assigned team / notes<input name="assignedTeam" maxlength="120" placeholder="Local team name or coordination note" /></label></div><div class="modal-actions"><button class="btn btn-primary" type="submit">Create work order</button></div></form>`);
    $('#workorder-form').onsubmit=e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.target));const w={id:uid('WO'),reportId,departmentId:v.departmentId,assignedTeam:v.assignedTeam,targetDate:v.targetDate,status:'Open',notes:[],createdAt:nowISO(),updatedAt:nowISO()};workspace.workOrders.unshift(w);r.departmentId=v.departmentId;r.status='Assigned';r.maintenanceHistory.push({at:nowISO(),note:`Local work order ${w.id} created.`});if(persist('work order created')){closeModal();renderAll();toast('Local work order created.');}};
  }
  function renderWorkOrders(){const filter=$('#workorder-filter')?.value||'';const items=workspace.workOrders.filter(w=>!filter||(filter==='Open'&&!['Completed','Cancelled'].includes(w.status))||w.status===filter);$('#workorders-table').innerHTML=items.length?tableHTML(['Work order','Linked report','Assigned to','Target date','Status','Actions'],items.map(w=>{const r=workspace.reports.find(x=>x.id===w.reportId);return [`<span class="row-title">${escapeHTML(w.id)}</span><span class="row-sub">${formatDate(w.createdAt)}</span>`,escapeHTML(r?.title||'Report deleted'),escapeHTML(workspace.departments.find(d=>d.id===w.departmentId)?.name||w.assignedTeam||'Unassigned'),formatDate(w.targetDate),`<span class="pill status">${escapeHTML(w.status)}</span>`,`<button class="table-action" data-wo-open="${escapeHTML(w.id)}">Manage</button>`];})):emptyState('No work orders','Open a report and create a local maintenance work order.');$$('[data-wo-open]').forEach(b=>b.onclick=()=>manageWorkOrder(b.dataset.woOpen));}
  function manageWorkOrder(id){const w=workspace.workOrders.find(x=>x.id===id),r=workspace.reports.find(x=>x.id===w.reportId);if(!w)return;modal(`Work order ${w.id}`,`<form id="wo-manage" class="modal-body"><div class="detail-box"><label>Linked issue</label><strong>${escapeHTML(r?.title||'Unknown report')}</strong></div><div class="modal-grid" style="margin-top:10px"><label class="field">Work order status<select name="status">${['Open','In Progress','Completed','Cancelled'].map(v=>`<option ${w.status===v?'selected':''}>${v}</option>`).join('')}</select></label><label class="field">Target date<input type="date" name="targetDate" value="${escapeHTML(w.targetDate||'')}" /></label><label class="field" style="grid-column:1/-1">Add progress note<textarea name="note" rows="3" placeholder="Record maintenance progress or completion details..."></textarea></label></div><p class="muted small">Completing a work order moves the issue to “Awaiting Verification”. It does not mark the issue resolved.</p><div class="modal-actions"><button class="btn btn-primary" type="submit">Save work order</button></div></form>`);$('#wo-manage').onsubmit=e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.target));w.status=v.status;w.targetDate=v.targetDate;w.updatedAt=nowISO();if(v.note.trim())w.notes.push({at:nowISO(),note:v.note.trim()});if(r){r.maintenanceHistory.push({at:nowISO(),note:`Work order ${w.id}: ${v.status}${v.note.trim()?` — ${v.note.trim()}`:''}`});if(v.status==='In Progress')r.status='In Progress';else if(v.status==='Completed')r.status='Awaiting Verification';else if(v.status==='Open')r.status='Assigned';}if(persist('work order updated')){closeModal();renderAll();toast(v.status==='Completed'?'Work order completed; issue awaits verification.':'Work order updated.');}};}
  function renderVerification(){const list=workspace.reports.filter(r=>r.status==='Awaiting Verification');$('#verification-list').innerHTML=list.length?list.map(r=>`<div class="recommendation"><strong>${escapeHTML(r.title)}</strong><span class="muted">${escapeHTML(r.id)} · Work complete; verification pending</span><div class="modal-actions"><button class="btn btn-primary" data-verify="${escapeHTML(r.id)}">Verify resolution</button><button class="btn btn-secondary" data-reopen="${escapeHTML(r.id)}">Reopen issue</button></div></div>`).join(''):emptyState('Nothing awaiting verification','Completed maintenance work orders appear here until the repair is verified.');$$('[data-verify]').forEach(b=>b.onclick=()=>verifyReport(b.dataset.verify));$$('[data-reopen]').forEach(b=>b.onclick=()=>reopenReport(b.dataset.reopen));}
  function verifyReport(id){const r=workspace.reports.find(x=>x.id===id);if(!r)return;modal('Verify repair',`<form id="verification-form" class="modal-body"><p>Confirm whether the reported issue has been resolved in the community.</p><label class="field">Verification result<select name="result"><option value="verified">Repair verified</option><option value="failed">Repair not resolved</option></select></label><label class="field" style="margin-top:10px">Verification notes<textarea name="notes" rows="3" required placeholder="Describe what was checked and observed..."></textarea></label><div class="modal-actions"><button class="btn btn-primary" type="submit">Save verification</button></div></form>`);$('#verification-form').onsubmit=e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.target));r.verificationNotes=v.notes.trim();if(v.result==='verified'){r.status='Resolved';r.resolvedAt=nowISO();r.resolutionDetails=v.notes.trim();}else{r.status='In Progress';r.maintenanceHistory.push({at:nowISO(),note:`Verification failed: ${v.notes.trim()}`});}r.maintenanceHistory.push({at:nowISO(),note:`Verification result: ${v.result}. ${v.notes.trim()}`});if(persist('resolution verification recorded')){closeModal();renderAll();toast(v.result==='verified'?'Resolution verified.':'Issue returned to in-progress.');}};}
  function reopenReport(id){const r=workspace.reports.find(x=>x.id===id);if(!r)return;r.status='In Progress';r.maintenanceHistory.push({at:nowISO(),note:'Issue manually reopened from verification.'});persist('issue reopened');renderAll();toast('Issue reopened.');}
  function groupBy(list,keyFn){const m=new Map();for(const item of list){const k=keyFn(item)||'Not specified';m.set(k,[...(m.get(k)||[]),item]);}return m;}
  function renderNeighborhoods(){const map=groupBy(workspace.reports,r=>r.neighborhood||r.ward||'Not specified');const rows=[...map.entries()].map(([name,reports])=>({name,total:reports.length,open:reports.filter(r=>r.status!=='Resolved').length,resolved:reports.filter(r=>r.status==='Resolved').length,critical:reports.filter(r=>scoreReport(r,new Date()).classification==='Critical').length,avg:Math.round(reports.reduce((n,r)=>n+scoreReport(r,new Date()).score,0)/reports.length)})).sort((a,b)=>b.total-a.total);
    $('#neighborhood-table').innerHTML=rows.length?tableHTML(['Ward / neighborhood','Reports','Open','Resolved','Critical','Average priority'],rows.map(r=>[escapeHTML(r.name),r.total,r.open,r.resolved,r.critical,`${r.avg}/100`])):emptyState('No neighborhood data','Add a ward or neighborhood to reports to compare areas.');
    const rec=[];for(const [name,reports] of map){const open=reports.filter(r=>r.status!=='Resolved');const categories=groupBy(open,r=>r.category);const top=[...categories.entries()].sort((a,b)=>b[1].length-a[1].length)[0];if(open.length>=2&&top)rec.push({title:`Review recurring ${top[0].toLowerCase()} in ${name}`,detail:`${top[1].length} of ${open.length} open report(s) in this area are classified as ${top[0]}.`,count:top[1].length});const crit=open.filter(r=>scoreReport(r,new Date()).classification==='Critical');if(crit.length)rec.push({title:`Prioritize critical issues in ${name}`,detail:`${crit.length} open report(s) in this area currently score as Critical.`,count:crit.length});}
    $('#recommendations-list').innerHTML=rec.length?rec.map(r=>`<div class="recommendation"><strong>${escapeHTML(r.title)}</strong>${escapeHTML(r.detail)}</div>`).join(''):emptyState('No actionable pattern identified','Recommendations appear only when the stored records meet explicit thresholds.');
  }
  function renderPriority(){const open=workspace.reports.filter(r=>r.status!=='Resolved').sort((a,b)=>scoreReport(b,new Date()).score-scoreReport(a,new Date()).score);$('#priority-table').innerHTML=open.length?tableHTML(['Report','Score','Top contributing factor','Category','Status'],open.map(r=>{const p=scoreReport(r,new Date());const top=[...p.factors].sort((a,b)=>b.points-a.points)[0];return [`<span class="row-title">${escapeHTML(r.title)}</span><span class="row-sub">${escapeHTML(r.id)}</span>`,`<strong>${p.score}</strong> <span class="pill ${p.classification.toLowerCase()}">${p.classification}</span>`,`${escapeHTML(top.name)} · ${top.points.toFixed(1)} pts`,escapeHTML(r.category),badgeStatus(r.status)];})):emptyState('No open issues','All recorded issues are resolved, or no reports have been created.');}
  function renderTrends(){const counts=new Map();for(const r of workspace.reports){const d=new Date(r.createdAt);if(Number.isNaN(d.getTime()))continue;const k=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;counts.set(k,(counts.get(k)||0)+1);}const all=[...counts.entries()].sort((a,b)=>a[0].localeCompare(b[0])).slice(-8),max=Math.max(1,...all.map(x=>x[1]));$('#monthly-chart').innerHTML=all.length?all.map(([m,n])=>`<div class="month-bar-wrap"><strong class="small">${n}</strong><div class="month-bar" style="height:${Math.max(3,n/max*140)}px"></div><span class="month-label">${new Date(`${m}-01`).toLocaleDateString(undefined,{month:'short',year:'2-digit'})}</span></div>`).join(''):emptyState('No historical records','Monthly activity is calculated from report creation dates.');const resolved=workspace.reports.filter(r=>r.status==='Resolved');const days=resolved.map(r=>r.resolvedAt?daysOld(r.createdAt,new Date(r.resolvedAt)):null).filter(n=>n!==null);$('#resolution-insight').innerHTML=`<div class="stat-value">${resolved.length}</div><div class="stat-caption">Resolved reports</div><div class="mini-rule"></div><p class="muted small">${days.length?`Mean time from report to resolution: ${(days.reduce((a,b)=>a+b,0)/days.length).toFixed(1)} days.`:'Resolution timing will appear after verified repairs are recorded.'}</p>`;}
  function renderData(){const counts=[['Reports',workspace.reports.length],['Assets',workspace.assets.length],['Departments',workspace.departments.length],['Work orders',workspace.workOrders.length]];$('#data-summary-grid').innerHTML=counts.map(([k,n])=>`<div class="stat-card"><div class="stat-top">${k}</div><div class="stat-value">${n}</div></div>`).join('');}
  function renderSettings(){const bytes=new Blob([JSON.stringify(workspace)]).size;$('#storage-detail').innerHTML=`<div class="stat-value">${formatBytes(bytes)}</div><div class="stat-caption">Estimated JSON payload size</div><div class="chart-track" style="margin:12px 0"><div class="chart-fill" style="width:${Math.min(100,bytes/4e6*100)}%"></div></div><p class="muted small">This is a payload-size estimate, not an exact browser quota measurement. LocalStorage capacity differs by browser and profile. ${bytes>3.5*1024*1024?'Storage is approaching a common limit; export a backup or remove unused evidence.':''}</p>`;$('#dark-mode-setting').checked=workspace.settings.theme!=='light';document.body.classList.toggle('light-theme',workspace.settings.theme==='light');}
  function formatBytes(bytes){if(bytes<1024)return `${bytes} B`;if(bytes<1024*1024)return `${(bytes/1024).toFixed(1)} KB`;return `${(bytes/1024/1024).toFixed(2)} MB`;}
  function exportJSON(){const payload=JSON.stringify({...workspace,exportedAt:nowISO()},null,2);downloadFile(payload,`HEILOS InfraWeave-backup-${new Date().toISOString().slice(0,10)}.json`,'application/json');toast('Workspace backup exported.');}
  function downloadFile(content,name,type){const blob=new Blob([content],{type}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);}
  function csvCell(x){const s=String(x??'');return /[",\n\r]/.test(s)?`"${s.replace(/"/g,'""')}"`:s;}
  function exportCSV(){const cols=['id','title','description','category','severity','ward','neighborhood','location','lat','lng','affectedPopulation','status','createdAt','resolvedAt'];const out=[cols.join(','),...workspace.reports.map(r=>cols.map(c=>csvCell(r[c])).join(','))].join('\r\n');downloadFile(out,'HEILOS InfraWeave-reports.csv','text/csv;charset=utf-8');toast('Report CSV exported.');}
  async function importJSON(file){if(!file)return;if(file.size>50*1024*1024){toast('Backup file exceeds the 50 MB import limit.',true);return;}try{const parsed=JSON.parse(await file.text()),validated=validateWorkspace(parsed);if(!confirm(`Restore backup with ${validated.reports.length} reports, ${validated.assets.length} assets, ${validated.departments.length} departments, and ${validated.workOrders.length} work orders? This replaces current local data.`))return;const old=workspace;workspace=validated;if(!persist('workspace restored')){workspace=old;return;}renderAll();toast('Workspace restored and validated.');}catch(e){toast(`Import failed: ${e.message}`,true);}finally{$('#import-json').value='';}}
  function parseCSV(text){
    const rows=[];let row=[],cell='',quoted=false;
    for(let i=0;i<text.length;i++){
      const ch=text[i];
      if(quoted){if(ch==='"'&&text[i+1]==='"'){cell+='"';i++;}else if(ch==='"'){quoted=false;}else{cell+=ch;}}
      else if(ch==='"'){quoted=true;}
      else if(ch===','){row.push(cell);cell='';}
      else if(ch==='\n'){row.push(cell.replace(/\r$/,''));rows.push(row);row=[];cell='';}
      else{cell+=ch;}
    }
    if(quoted)throw new Error('CSV contains an unclosed quoted field.');
    if(cell.length||row.length){row.push(cell.replace(/\r$/,''));rows.push(row);}
    if(!rows.length)return [];
    const headers=rows.shift().map(h=>h.replace(/^\uFEFF/,'').trim().toLowerCase());
    return rows.filter(r=>r.some(v=>v.trim()!=='')).map(values=>Object.fromEntries(headers.map((h,i)=>[h,values[i]??''])));
  }
  async function importCSV(file){
    if(!file)return;
    if(file.size>10*1024*1024){toast('CSV file exceeds the 10 MB import limit.',true);$('#import-csv').value='';return;}
    try{
      const rows=parseCSV(await file.text());
      if(!rows.length)throw new Error('CSV contains no report rows.');
      if(!('title' in rows[0])||!('description' in rows[0]))throw new Error('CSV must include title and description columns.');
      if(rows.length>5000)throw new Error('CSV import is limited to 5,000 report rows at a time.');
      const existingIds=new Set(workspace.reports.map(r=>r.id));
      const incoming=rows.map((v,index)=>{
        const requestedId=String(v.id||'').trim(),id=requestedId&&!existingIds.has(requestedId)?requestedId:uid('CGR');existingIds.add(id);
        const severity=Number(v.severity||3),population=Number(v.affectedpopulation||0),lat=v.lat===''||v.lat===undefined?null:Number(v.lat),lng=v.lng===''||v.lng===undefined?null:Number(v.lng);
        const category=CATEGORIES.includes(v.category)?v.category:'General infrastructure';
        const status=STATUS.includes(v.status)?v.status:'Reported';
        const createdAt=v.createdat&&Number.isFinite(Date.parse(v.createdat))?new Date(v.createdat).toISOString():nowISO();
        const report={id,title:String(v.title||'').trim(),description:String(v.description||'').trim(),category,severity,impact:{safety:Number(v.safety||0),health:Number(v.health||0),accessibility:Number(v.accessibility||0),environment:Number(v.environment||0)},affectedPopulation:population,ward:String(v.ward||''),neighborhood:String(v.neighborhood||''),location:String(v.location||''),lat,lng,assetId:String(v.assetid||''),departmentId:'',status,createdAt,recurrenceCount:Number(v.recurrencecount||0),evidence:[],maintenanceHistory:[],resolutionDetails:'',verificationNotes:''};
        const error=checkCandidate(report);if(error)throw new Error(`CSV row ${index+2}: ${error}`);return report;
      });
      if(!confirm(`Import and append ${incoming.length} validated report(s)? Existing records will be kept. CSV import does not include photo evidence.`))return;
      const snapshot=JSON.parse(JSON.stringify(workspace));workspace.reports=[...incoming,...workspace.reports];
      if(!persist('CSV reports imported')){workspace=snapshot;return;}
      renderAll();toast(`${incoming.length} report(s) imported from CSV.`);
    }catch(error){toast(`CSV import failed: ${error.message}`,true);}finally{$('#import-csv').value='';}
  }

  function modal(title,content){$('#modal-title').textContent=title;$('#modal-content').innerHTML=content;$('#modal-backdrop').hidden=false;$('#modal-close').focus();}
  function closeModal(){$('#modal-backdrop').hidden=true;$('#modal-content').innerHTML='';}
  function requestLocation(){if(!navigator.geolocation){toast('Browser location is not available.',true);return;}navigator.geolocation.getCurrentPosition(pos=>{selectedLocation={lat:pos.coords.latitude,lng:pos.coords.longitude};$('#report-lat').value=selectedLocation.lat.toFixed(6);$('#report-lng').value=selectedLocation.lng.toFixed(6);toast('Current coordinates added to the report form.');showPage('reporting');},err=>toast(`Location permission was not granted: ${err.message}`,true),{enableHighAccuracy:false,timeout:10000});}

  // Event wiring
  $$('.nav-item').forEach(b=>b.addEventListener('click',()=>showPage(b.dataset.page)));
  $$('[data-go]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.go==='reporting')startNewReport();else showPage(b.dataset.go);}));
  $('#mobile-menu').onclick=()=>$('#sidebar').classList.toggle('open');
  $('#theme-toggle').onclick=()=>{workspace.settings.theme=workspace.settings.theme==='light'?'dark':'light';persist('theme changed');renderSettings();};
  $('#dark-mode-setting').onchange=e=>{workspace.settings.theme=e.target.checked?'dark':'light';persist('theme changed');renderSettings();};
  $('#modal-close').onclick=closeModal;$('#modal-backdrop').addEventListener('click',e=>{if(e.target.id==='modal-backdrop')closeModal();});
  $('#report-form').addEventListener('submit',saveReport);$('#reset-report-form').onclick=resetReportForm;
  $('#report-photo').addEventListener('change',async e=>{const files=[...e.target.files];e.target.value='';for(const file of files){if(pendingPhotos.length>=MAX_PHOTOS){toast(`A report can store up to ${MAX_PHOTOS} images.`,true);break;}try{const photo=await compressImage(file);pendingPhotos.push(photo);renderPhotoPreview();}catch(err){toast(err.message,true);}}});
  $('#classify-description').onclick=()=>{const r=runClassificationUI($('#report-description').value,'#classification-result');if(r.candidates.length===1)$('#report-category').value=r.primary;};
  $('#run-intelligence').onclick=()=>runClassificationUI($('#intelligence-text').value,'#intelligence-output');
  ['#report-search','#report-status-filter','#report-category-filter','#report-sort'].forEach(s=>$(s).addEventListener('input',renderReports));
  ['#map-priority-filter','#map-ward-filter'].forEach(s=>$(s).addEventListener('change',renderMap));
  $('#request-location').onclick=requestLocation;$('#add-asset').onclick=()=>editAsset();$('#add-department').onclick=()=>editDepartment();$('#workorder-filter').onchange=renderWorkOrders;
  $('#export-json').onclick=exportJSON;$('#export-csv').onclick=exportCSV;$('#import-json').onchange=e=>importJSON(e.target.files[0]);$('#import-csv').onchange=e=>importCSV(e.target.files[0]);
  $('#delete-workspace').onclick=()=>{if(!confirm('Permanently delete all HEILOS InfraWeave records, including compressed evidence, from this browser? Export a backup first if needed.'))return;localStorage.removeItem(STORAGE_KEY);workspace=emptyWorkspace();persist('new empty workspace initialized');renderAll();toast('Local workspace cleared.');};
  window.addEventListener('hashchange',()=>showPage(location.hash.slice(1)||'overview'));
  populateFormOptions();renderAll();showPage(location.hash.slice(1)||'overview');
  if('serviceWorker' in navigator && location.protocol==='file:') console.info('Offline caching is available when served from localhost or HTTPS.');
})();
