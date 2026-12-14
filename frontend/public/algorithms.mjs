const RULES = {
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
  'Public toilet maintenance': ['public toilet','restroom','toilet maintenance','పబ్లిక్ టాయిలెట్','మరుగుదొడ్డి','सार्वजनिक शौचालय','सार्वजनिक टॉयलेट']
};
export const clamp = (n,min,max) => Math.min(max,Math.max(min,n));
export function normalizeText(s){return String(s||'').toLowerCase().normalize('NFKC').replace(/[.,!?;:()[\]{}"'`~@#$%^&*+=|\\/<>_-]/g,' ').replace(/\s+/g,' ').trim();}
export function classify(text){
  const normalized=normalizeText(text);if(!normalized)return {status:'empty',candidates:[],language:'und',primary:'General infrastructure',ambiguous:false,explanation:'No description provided.'};
  const candidates=[];
  for(const [category,phrases] of Object.entries(RULES)){const hits=phrases.filter(p=>normalized.includes(normalizeText(p)));if(hits.length)candidates.push({category,matches:hits,matchCount:hits.length,strength:Math.min(1,.35+hits.length*.2)});}
  candidates.sort((a,b)=>b.matchCount-a.matchCount);
  const language=/[\u0C00-\u0C7F]/.test(text)?'te':/[\u0900-\u097F]/.test(text)?'hi':'en';
  return {status:candidates.length?'matched':'unmatched',language,candidates,primary:candidates[0]?.category||'General infrastructure',ambiguous:candidates.length>1,explanation:candidates.length?`Matched ${candidates.reduce((n,c)=>n+c.matchCount,0)} phrase(s) across ${candidates.length} candidate category/categories.`:'No configured phrase matched. Manual category selection is recommended.'};
}
export function calculatePriority(report,reference=new Date(),recurrenceOverride=null){
  const created=Date.parse(report.createdAt),age=Number.isFinite(created)?Math.max(0,(reference.getTime()-created)/86400000):0;
  const severity=clamp(Number(report.severity)||1,1,5),recurrence=recurrenceOverride??Number(report.recurrenceCount||0);
  const factors=[
    {name:'Severity',points:severity*3,maximum:15,detail:`Severity ${severity}/5 × 3`},
    {name:'Public safety',points:clamp(Number(report.impact?.safety)||0,0,20),maximum:20,detail:'Based on the recorded safety impact.'},
    {name:'Health',points:clamp(Number(report.impact?.health)||0,0,15),maximum:15,detail:'Based on the recorded health impact.'},
    {name:'Accessibility',points:clamp(Number(report.impact?.accessibility)||0,0,10),maximum:10,detail:'Based on the recorded accessibility impact.'},
    {name:'Environment',points:clamp(Number(report.impact?.environment)||0,0,10),maximum:10,detail:'Based on the recorded environmental impact.'},
    {name:'Affected population',points:Math.min(10,Math.max(0,Number(report.affectedPopulation)||0)/1000*10),maximum:10,detail:`${Number(report.affectedPopulation)||0} people recorded; capped at 1,000 for this factor.`},
    {name:'Recurring incidents',points:Math.min(10,Math.max(0,recurrence)*2),maximum:10,detail:`${Math.max(0,recurrence)} related prior incident(s) recorded.`},
    {name:'Issue age',points:Math.min(5,age/30),maximum:5,detail:`Approximately ${Math.floor(age)} day(s) since reporting; maximum 5 points at 150 days.`},
    {name:'Workflow state',points:({'Reported':5,'Under Review':4,'Assigned':3,'In Progress':2,'Awaiting Verification':1,'Resolved':0}[report.status]??5),maximum:5,detail:`Workflow state: ${report.status||'Reported'}.`}
  ];
  const score=clamp(Math.round(factors.reduce((s,f)=>s+f.points,0)),0,100),classification=score>=80?'Critical':score>=65?'High':score>=40?'Medium':'Low';
  return {score,classification,factors,explanation:factors.filter(f=>f.points>0).sort((a,b)=>b.points-a.points).map(f=>`${f.name}: ${f.points.toFixed(1)} / ${f.maximum} — ${f.detail}`)};
}
export function haversineKm(a,b){if([a.lat,a.lng,b.lat,b.lng].some(v=>v===null||v===undefined||!Number.isFinite(Number(v))))return null;const rad=d=>d*Math.PI/180,lat1=rad(Number(a.lat)),lat2=rad(Number(b.lat)),dLat=lat2-lat1,dLon=rad(Number(b.lng)-Number(a.lng)),h=Math.sin(dLat/2)**2+Math.cos(lat1)*Math.cos(lat2)*Math.sin(dLon/2)**2;return 6371*2*Math.atan2(Math.sqrt(h),Math.sqrt(Math.max(0,1-h)));}
function tokens(s){return new Set(normalizeText(s).split(' ').filter(t=>t.length>2));}
export function jaccard(a,b){const A=tokens(a),B=tokens(b);if(!A.size||!B.size)return 0;let n=0;for(const x of A)if(B.has(x))n++;return n/(A.size+B.size-n);}
export function findDuplicateCandidates(candidate,reports,excludeId=null){return reports.filter(r=>r.id!==excludeId).map(r=>{const sameCategory=r.category===candidate.category,sameArea=(candidate.ward&&r.ward&&candidate.ward.toLowerCase()===r.ward.toLowerCase())||(candidate.neighborhood&&r.neighborhood&&candidate.neighborhood.toLowerCase()===r.neighborhood.toLowerCase()),distanceKm=haversineKm(candidate,r),textSimilarity=jaccard(candidate.description,r.description),proximity=distanceKm!==null?distanceKm<=.5:sameArea,probability=(sameCategory?.4:0)+(proximity?.35:0)+(textSimilarity*.25);return {report:r,distanceKm,textSimilarity,probability,sameCategory,sameArea};}).filter(x=>x.probability>=.45&&(x.distanceKm===null?x.sameArea||x.textSimilarity>=.35:x.distanceKm<=2||x.textSimilarity>=.4)).sort((a,b)=>b.probability-a.probability);}
