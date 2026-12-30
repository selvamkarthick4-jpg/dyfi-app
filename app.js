"use strict";
const DISTRICTS=[["வடசென்னை","north-chennai"],["மத்தியசென்னை","central-chennai"],["தென்சென்னை","south-chennai"],["திருவள்ளூர்","tiruvallur"],["காஞ்சிபுரம்","kanchipuram"],["செங்கல்பட்டு","chengalpattu"],["வேலூர்","vellore"],["இராணிப்பேட்டை","ranipet"],["விழுப்புரம்","villupuram"],["கள்ளக்குறிச்சி","kallakurichi"],["திருவண்ணாமலை","tiruvannamalai"],["கடலூர்","cuddalore"],["நாகப்பட்டினம்","nagapattinam"],["மயிலாடுதுறை","mayiladuthurai"],["திருவாரூர்","tiruvarur"],["தஞ்சாவூர்","thanjavur"],["பெரம்பலூர்","perambalur"],["அரியலூர்","ariyalur"],["கரூர்","karur"],["திருச்சி மாநகர்","trichy-city"],["திருச்சி புறநகர்","trichy-rural"],["புதுக்கோட்டை","pudukkottai"],["சிவகங்கை","sivaganga"],["இராமநாதபுரம்","ramanathapuram"],["தூத்துக்குடி","thoothukudi"],["கன்னியாகுமரி","kanniyakumari"],["திருநெல்வேலி","tirunelveli"],["தென்காசி","tenkasi"],["விருதுநகர்","virudhunagar"],["மதுரை புறநகர்","madurai-rural"],["மதுரை மாநகர்","madurai-city"],["தேனி","theni"],["திண்டுக்கல்","dindigul"],["ஈரோடு","erode"],["கோவை","coimbatore"],["திருப்பூர்","tiruppur"],["நீலகிரி","nilgiris"],["நாமக்கல்","namakkal"],["சேலம்","salem"],["தருமபுரி","dharmapuri"],["கிருஷ்ணகிரி","krishnagiri"]];
const POSITIONS=["கிளை தலைவர்","கிளை செயலாளர்","துணைத் தலைவர் 1","துணைத் தலைவர் 2","துணைச் செயலாளர் 1","துணைச் செயலாளர் 2","உறுப்பினர் 1","உறுப்பினர் 2","உறுப்பினர் 3","உறுப்பினர் 4","உறுப்பினர் 5","உறுப்பினர் 6","கிளை நடத்திய மாவட்டக் குழு உறுப்பினர்"];
/* ---------- committees: district (36) + intermediate (19) ---------- */
const seq=(label,n)=>Array.from({length:n},(_,i)=>label+" "+(i+1));
const COMMITTEES={
  district:{collection:"district_committees",title:"மாவட்டக்குழுக்கள்",short:"மாவட்டக்குழு",nameLabel:"மாவட்டக் குழு பெயர்",
    positions:["மாவட்டத் தலைவர்","மாவட்ட செயலாளர்","மாவட்ட பொருளாளர்",
      ...seq("மாவட்ட துணைத் தலைவர்",3),...seq("மாவட்ட துணைச் செயலாளர்",3),
      ...seq("செயற்குழு உறுப்பினர்",7),...seq("மாவட்டக் குழு உறுப்பினர்",20)]},
  intermediate:{collection:"intermediate_committees",title:"பகுதி குழுக்கள்",short:"பகுதி குழு",nameLabel:"பகுதி குழு பெயர்",
    positions:["பகுதி குழு தலைவர்","பகுதி குழு செயலாளர்","பகுதி குழு பொருளாளர்",
      ...seq("துணைத் தலைவர்",3),...seq("துணைச் செயலாளர்",3),
      ...seq("கமிட்டி உறுப்பினர்",10)]}};
const cfg=window.DYFI_CONFIG||{};
const FB=cfg.FIREBASE_CONFIG||{};
const DEMO=!(FB.apiKey&&FB.projectId&&window.firebase);
let auth=null,db=null;
if(!DEMO){firebase.initializeApp(FB);auth=firebase.auth();db=firebase.firestore();}
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let me=null,branches=[],users=[],currentTab="district";
let committees={district:[],intermediate:[]},committeeErr={};
const ROLE_LABELS={admin:"நிர்வாகி (Admin)",president:"மாவட்ட தலைவர்",secretary:"மாவட்ட செயலாளர்","state-leader":"மாநில தலைவர்","state-committee":"மாநிலக் குழு உறுப்பினர்",other:"மற்றவர்"};
const roleLabel=r=>ROLE_LABELS[r]||r;
const VIEW_ALL=["admin","state-leader","state-committee","other"];
const canViewAll=()=>!!me&&VIEW_ALL.includes(me.role);
const canEdit=()=>!!me&&["admin","state-leader","president","secretary"].includes(me.role);
const readOnly=()=>!!me&&["state-committee","other"].includes(me.role);
const canEditDistrict=d=>!!me&&(me.role==="admin"||me.role==="state-leader"||((me.role==="president"||me.role==="secretary")&&me.district===d));
/* Committees: admin full edit/delete; district president/secretary fill/edit
   OWN district only (no delete); state leaders/committee/other view only. */
const canEditCommittee=d=>!!me&&(me.role==="admin"||((me.role==="president"||me.role==="secretary")&&me.district===d));
const canCreateCommittee=()=>!!me&&["admin","president","secretary"].includes(me.role);
/* ---------- automated unit number: TN<district code> <seq> ---------- */
const districtCode=d=>{const i=DISTRICTS.findIndex(x=>x[0]===d);return i<0?0:i+1;};
const formatUnitNo=(district,seq)=>"TN"+String(districtCode(district)).padStart(2,"0")+" "+String(seq).padStart(4,"0");
function nextUnitNo(district,list){
  const code=districtCode(district);
  const inDistrict=(list||branches).filter(b=>b.district===district);
  let maxSeq=0;
  for(const b of inDistrict){
    const m=String(b.branch_no||"").trim().match(/^TN(\d{2})\s+(\d{4})$/i);
    if(m&&+m[1]===code)maxSeq=Math.max(maxSeq,+m[2]);
  }
  // Legacy numbers (e.g. SC-01) are ignored for seq, but the branch count is a
  // fallback floor so a new automated number never collides with existing units.
  return formatUnitNo(district,Math.max(maxSeq,inDistrict.length)+1);
}
/* ---------- unit meeting dates ---------- */
const validDate=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&!isNaN(Date.parse(d));
const normalizeMeetingDates=list=>[...new Set((Array.isArray(list)?list:[]).map(x=>String(x).trim()).filter(validDate))].sort().reverse();
const meetingDates=b=>normalizeMeetingDates(b&&b.meeting_dates);
function parseMeetingDates(text){
  const parts=String(text||"").split(/[\s,;]+/).map(x=>x.trim()).filter(Boolean);
  const bad=parts.filter(x=>!validDate(x));
  if(bad.length)throw new Error("கூட்ட நாள் தவறு: "+bad.join(", ")+" (YYYY-MM-DD வடிவில் இருக்க வேண்டும்)");
  return normalizeMeetingDates(parts);
}

/* ---------- demo store ---------- */
const store=(()=>{try{localStorage.setItem("__t","1");localStorage.removeItem("__t");return localStorage}catch(e){const m={};return{getItem:k=>(k in m?m[k]:null),setItem:(k,v)=>{m[k]=String(v)},removeItem:k=>{delete m[k]}}}})();
function demoSeed(){
  if(store.getItem("dyfi_demo_v4")){const d=demoLoad();let changed=false;
    for(const k of Object.keys(COMMITTEES))if(!Array.isArray(d[k+"_committees"])){d[k+"_committees"]=[];changed=true;}
    if(changed)demoSave(d);return;}
  const m=(name,mobile,age,gender,occ)=>({name,mobile,age,gender,occupation:occ,voter_id:"",aadhaar:"",blood_group:"",note:""});
  const blank=()=>({name:"",mobile:"",age:"",gender:"",occupation:"",voter_id:"",aadhaar:"",blood_group:"",note:""});
  const term=(date,list)=>({date,members:POSITIONS.map((_,i)=>list[i]||blank())});
  const data={
    users:[
      {username:"admin",password:"admin123",role:"admin",district:"",active:true},
      {username:"south-chennai-secretary",password:"demo123",role:"secretary",district:"தென்சென்னை",active:true},
      {username:"madurai-city-president",password:"demo123",role:"president",district:"மதுரை மாநகர்",active:true},
      {username:"state-leader-1",password:"demo123",role:"state-leader",district:"",active:true},
      {username:"state-committee-1",password:"demo123",role:"state-committee",district:"",active:true},
      {username:"other-1",password:"demo123",role:"other",district:"",active:true}],
    branches:[
      {id:"d1",district:"தென்சென்னை",branch_no:"TN03 0001",meeting_dates:["2026-12-20","2026-11-15"],area_committee:"அடையாறு பகுதிக்குழு",branch_name:"அடையாறு கிளை (DEMO)",
       terms:[term("2025-12-10",[m("மாதிரி தலைவர்","9000000001","28","ஆண்","வேலை"),m("மாதிரி செயலாளர்","9000000002","26","பெண்","மாணவி")]),
              term("2026-12-10",[m("புதிய தலைவர்","9000000003","30","ஆண்","வேலை"),m("மாதிரி செயலாளர்","9000000002","27","பெண்","வேலை")])]},
      {id:"d2",district:"மதுரை மாநகர்",branch_no:"TN31 0001",meeting_dates:["2026-12-05"],area_committee:"மைய பகுதிக்குழு",branch_name:"மதுரை மைய கிளை (DEMO)",
       terms:[term("2026-11-20",[m("மாதிரி தலைவர்","9000000011","29","ஆண்","வேலை"),m("மாதிரி செயலாளர்","9000000012","25","ஆண்","மாணவர்")])]}],
    district_committees:[
      {id:"dc1",district:"தென்சென்னை",committee_name:"தென்சென்னை மாவட்டக் குழு (DEMO)",formed_date:"2026-12-01",
       members:COMMITTEES.district.positions.map((position,i)=>({...blank(),position,
         ...(i===0?m("மாதிரி மாவட்டத் தலைவர்","9000000101","34","ஆண்","வேலை"):{}) ,
         ...(i===1?m("மாதிரி மாவட்ட செயலாளர்","9000000102","32","பெண்","வேலை"):{})}))}],
    intermediate_committees:[
      {id:"ic1",district:"தென்சென்னை",committee_name:"அடையாறு பகுதி குழு (DEMO)",formed_date:"2026-12-05",
       members:COMMITTEES.intermediate.positions.map((position,i)=>({...blank(),position,
         ...(i===0?m("மாதிரி தலைவர்","9000000201","30","ஆண்","வேலை"):{}) ,
         ...(i===1?m("மாதிரி செயலாளர்","9000000202","28","பெண்","வேலை"):{})}))}]};
  store.setItem("dyfi_demo_v4",JSON.stringify(data));
}
const demoLoad=()=>JSON.parse(store.getItem("dyfi_demo_v4"));
const demoSave=d=>store.setItem("dyfi_demo_v4",JSON.stringify(d));

/* ---------- data layer ---------- */
async function login(username,password){
  if(DEMO){demoSeed();const d=demoLoad();const u=d.users.find(x=>x.username===username&&x.password===password);
    if(!u)throw new Error("பயனர் பெயர் / கடவுச்சொல் தவறு");if(!u.active)throw new Error("கணக்கு முடக்கப்பட்டுள்ளது");
    me={username:u.username,role:u.role,district:u.district};return;}
  const email=username.includes("@")?username:username+"@app.dyfitamilnadu.org";
  let cred;try{cred=await auth.signInWithEmailAndPassword(email,password);}
  catch(e){throw new Error("பயனர் பெயர் / கடவுச்சொல் தவறு");}
  const snap=await db.collection("profiles").doc(cred.user.uid).get();
  if(!snap.exists){await auth.signOut();throw new Error("Profile கிடைக்கவில்லை — Admin-ஐ தொடர்பு கொள்ளவும்");}
  const p=snap.data();
  if(!p.active){await auth.signOut();throw new Error("கணக்கு முடக்கப்பட்டுள்ளது");}
  me={uid:cred.user.uid,username:p.username,role:p.role,district:p.district||""};
}
async function loadBranches(){
  if(DEMO){branches=demoLoad().branches.map(b=>({...b,meeting_dates:meetingDates(b)}));
    if(!canViewAll())branches=branches.filter(b=>b.district===me.district);}
  else{let q=db.collection("branches");
    if(!canViewAll())q=q.where("district","==",me.district);
    const snap=await q.get();
    branches=snap.docs.map(d=>{const b={id:d.id,...d.data()};b.meeting_dates=meetingDates(b);return b;})
      .sort((a,b)=>a.district.localeCompare(b.district,"ta")||String(a.branch_no).localeCompare(String(b.branch_no)));}
}
async function saveBranch(b){
  if(!canEditDistrict(b.district))throw new Error(readOnly()?"உங்கள் கணக்கு பார்க்க மட்டும் (read-only)":"இந்த மாவட்டத்தை திருத்த அனுமதி இல்லை");
  b.meeting_dates=normalizeMeetingDates(b.meeting_dates);
  const existing=branches.find(x=>String(x.id)===String(b.id));
  if(existing)b.branch_no=existing.branch_no; // edit / re-conduct: number never changes
  else b.branch_no=nextUnitNo(b.district,branches); // new unit: recompute at save time
  const dup=branches.find(x=>x.id!==b.id&&x.district===b.district&&String(x.branch_no).trim()===String(b.branch_no).trim());
  if(dup)throw new Error("இந்த கிளை எண் இந்த மாவட்டத்தில் ஏற்கனவே உள்ளது");
  if(DEMO){const d=demoLoad();const i=d.branches.findIndex(x=>x.id===b.id);
    if(i>=0)d.branches[i]=b;else d.branches.push(b);demoSave(d);}
  else{const row={district:b.district,branch_no:b.branch_no,area_committee:b.area_committee,branch_name:b.branch_name,terms:b.terms,meeting_dates:b.meeting_dates,updated_at:new Date().toISOString()};
    if(b.id&&!String(b.id).startsWith("new"))await db.collection("branches").doc(b.id).set(row,{merge:true});
    else await db.collection("branches").add(row);}
  await loadBranches();
}
async function addMeetingDate(b,date){
  if(!canEditDistrict(b.district))throw new Error(readOnly()?"உங்கள் கணக்கு பார்க்க மட்டும் (read-only)":"இந்த மாவட்டத்தை திருத்த அனுமதி இல்லை");
  if(!validDate(date))throw new Error("கூட்ட நாளை தேர்வு செய்யவும்");
  const dates=normalizeMeetingDates([...meetingDates(b),date]);
  if(DEMO){const d=demoLoad();const x=d.branches.find(y=>String(y.id)===String(b.id));
    if(x)x.meeting_dates=dates;demoSave(d);}
  else await db.collection("branches").doc(b.id).update({meeting_dates:dates,updated_at:new Date().toISOString()});
  await loadBranches();
}
async function deleteBranch(id){
  if(me.role!=="admin")throw new Error("Admin மட்டும் நீக்க முடியும்");
  if(DEMO){const d=demoLoad();d.branches=d.branches.filter(x=>x.id!==id);demoSave(d);}
  else await db.collection("branches").doc(id).delete();
  await loadBranches();
}
async function loadCommittees(type){
  const key=type+"_committees";
  try{
    if(DEMO){demoSeed();committees[type]=(demoLoad()[key]||[]).slice();
      if(!canViewAll())committees[type]=committees[type].filter(c=>c.district===me.district);}
    else{let q=db.collection(COMMITTEES[type].collection);
      if(!canViewAll())q=q.where("district","==",me.district);
      const snap=await q.get();
      committees[type]=snap.docs.map(d=>({id:d.id,...d.data()}));}
    committees[type].sort((a,b)=>a.district.localeCompare(b.district,"ta")||String(a.committee_name).localeCompare(String(b.committee_name),"ta"));
    committeeErr[type]="";
  }catch(e){committees[type]=[];committeeErr[type]="தரவு ஏற்ற முடியவில்லை — புதிய Firestore rules publish ஆகியுள்ளதா என Admin-இடம் கேட்கவும்.";}
}
async function saveCommittee(type,c){
  if(!canEditCommittee(c.district))throw new Error("இந்த மாவட்டக் குழுவை திருத்த அனுமதி இல்லை (மாநில தலைவர்கள் பார்க்க மட்டும்)");
  if(type==="district"){
    const dup=committees.district.find(x=>String(x.id)!==String(c.id)&&x.district===c.district);
    if(dup)throw new Error("இந்த மாவட்டத்திற்கு ஏற்கனவே ஒரு மாவட்டக் குழு பதிவு உள்ளது — அதையே திருத்தவும்");}
  const key=type+"_committees";
  if(DEMO){const d=demoLoad();d[key]=d[key]||[];const i=d[key].findIndex(x=>String(x.id)===String(c.id));
    if(i>=0)d[key][i]=c;else d[key].push(c);demoSave(d);}
  else{const row={district:c.district,committee_name:c.committee_name,formed_date:c.formed_date,members:c.members,updated_at:new Date().toISOString()};
    if(c.id&&!String(c.id).startsWith("new"))await db.collection(COMMITTEES[type].collection).doc(c.id).set(row,{merge:true});
    else await db.collection(COMMITTEES[type].collection).add(row);}
  await loadCommittees(type);
}
async function deleteCommittee(type,id){
  if(me.role!=="admin")throw new Error("Admin மட்டும் நீக்க முடியும்");
  const key=type+"_committees";
  if(DEMO){const d=demoLoad();d[key]=(d[key]||[]).filter(x=>String(x.id)!==String(id));demoSave(d);}
  else await db.collection(COMMITTEES[type].collection).doc(id).delete();
  await loadCommittees(type);
}
async function loadUsers(){
  if(DEMO)users=demoLoad().users;
  else{const snap=await db.collection("profiles").get();
    users=snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>a.username.localeCompare(b.username));}
}

/* ---------- views ---------- */
function show(id){["login","list","detail","form","users","pass","committee-list","committee-detail","committee-form","membership"].forEach(v=>$("#view-"+v).hidden=v!==id);
  $("#tabs").hidden=!me||id==="login";
  $("#userbox").hidden=!me;if(me){$("#who").textContent=me.username+" · "+roleLabel(me.role)+(me.district?" · "+me.district:"");
  $("#btn-users").hidden=me.role!=="admin";$("#btn-add").hidden=!canEdit();}}
const cur=b=>b.terms[b.terms.length-1];
function renderList(){
  setActiveTab("branches");
  const q=$("#q").value.trim().toLowerCase(),df=$("#district-filter").value;
  let list=branches.filter(b=>(!df||b.district===df)&&(!q||JSON.stringify(b).toLowerCase().includes(q)));
  $("#count").textContent=list.length+" கிளைகள்";
  $("#empty").hidden=list.length>0;
  $("#empty").textContent=readOnly()?"கிளைகள் இல்லை. (உங்கள் கணக்கு பார்க்க மட்டும் — read-only)":'கிளைகள் இல்லை. "+ புதிய கிளை" அழுத்தி சேர்க்கவும்.';
  $("#branch-list").innerHTML=list.map(b=>{const t=cur(b);return `<article class="card neo branch" data-open="${esc(b.id)}">
    <span class="chip">${esc(b.district)}</span> <span class="chip">எண் ${esc(b.branch_no)}</span>
    <h3>${esc(b.branch_name)}</h3><div class="sub">${esc(b.area_committee)}<br>நடத்திய நாள்: ${esc(t.date)} · ${b.terms.length} term</div>
    <div>தலைவர்: <b>${esc(t.members[0].name||"—")}</b><br>செயலாளர்: <b>${esc(t.members[1].name||"—")}</b></div></article>`;}).join("");
  document.querySelectorAll("[data-open]").forEach(el=>el.onclick=()=>renderDetail(el.dataset.open));
}
function memberHtml(m,i,positions=POSITIONS){
  if(!m||!m.name)return `<div class="member"><b class="pos">${i+1}. ${positions[i]}</b> — <span class="sub">காலி</span></div>`;
  const mob=String(m.mobile||"").replace(/\D/g,"");
  return `<div class="member"><b class="pos">${i+1}. ${positions[i]}</b><br><b>${esc(m.name)}</b>
    ${m.age?" · வயது "+esc(m.age):""}${m.gender?" · "+esc(m.gender):""}${m.occupation?" · "+esc(m.occupation):""}
    ${m.blood_group?"<br>இரத்தப் பிரிவு: "+esc(m.blood_group):""}${m.voter_id?"<br>Voter ID: "+esc(m.voter_id):""}${m.aadhaar?"<br>Aadhaar: "+esc(m.aadhaar):""}${m.note?"<br><span class=sub>"+esc(m.note)+"</span>":""}
    ${mob?`<div class="actions"><a class="btn ghost sm" href="tel:+91${mob}">📞 அழை</a>
    <a class="btn ghost sm" target="_blank" rel="noopener" href="https://wa.me/91${mob}">WhatsApp</a></div>`:""}</div>`;
}
function renderDetail(id){
  const b=branches.find(x=>String(x.id)===String(id));if(!b)return;
  const t=cur(b);
  $("#view-detail").innerHTML=`<button class="btn ghost" data-back>← கிளைகள்</button>
   <div class="card glass" style="margin-top:12px"><span class="chip">${esc(b.district)}</span> <span class="chip">எண் ${esc(b.branch_no)}</span>
   <h1>${esc(b.branch_name)}</h1><p class="sub">${esc(b.area_committee)} · கிளை நடத்திய நாள்: ${esc(t.date)}</p>
   <h2>கிளை கூட்ட நாட்கள்</h2>
   ${meetingDates(b).length?`<div>${meetingDates(b).map(d=>`<span class="chip">${esc(d)}</span>`).join(" ")}</div>`:'<p class="sub">கூட்ட நாட்கள் இன்னும் சேர்க்கப்படவில்லை.</p>'}
   ${canEditDistrict(b.district)?`<div class="cols" style="margin-top:8px"><label>புதிய கூட்ட நாள்<input id="d-meeting-date" type="date"></label></div>
   <div class="actions"><button class="btn" id="d-add-meeting">கூட்ட நாள் சேர்</button></div>`:""}
   ${t.members.map(memberHtml).join("")}
   <div class="actions">
     ${canEditDistrict(b.district)?'<button class="btn primary" id="d-edit">திருத்து</button><button class="btn" id="d-reconduct">மீண்டும் கிளை நடத்து (புதிய term)</button>':""}
     <button class="btn ghost" id="d-copy">விவரம் copy</button>
     ${me.role==="admin"?'<button class="btn danger" id="d-del">நீக்கு (Admin)</button>':""}
   </div><p class="err" id="d-msg"></p>
   ${b.terms.length>1?`<details><summary>பழைய term-கள் (${b.terms.length-1})</summary>${b.terms.slice(0,-1).reverse().map(o=>
     `<h2>${esc(o.date)}</h2>${o.members.map(memberHtml).join("")}`).join("")}</details>`:""}
   </div>`;
  show("detail");bindBack();
  const am=$("#d-add-meeting");if(am)am.onclick=async()=>{
    try{await addMeetingDate(b,$("#d-meeting-date").value);renderDetail(b.id);}
    catch(e){$("#d-msg").textContent=e.message;}};
  const ed=$("#d-edit");if(ed)ed.onclick=()=>renderForm(b,false);
  const rc=$("#d-reconduct");if(rc)rc.onclick=()=>renderForm(b,true);
  $("#d-copy").onclick=async()=>{const txt=`${b.branch_name} (${b.district}, எண் ${b.branch_no})\n${b.area_committee} · ${t.date}\n`+
    t.members.map((m,i)=>m.name?`${i+1}. ${POSITIONS[i]}: ${m.name} ${m.mobile||""}`:"").filter(Boolean).join("\n")+
    (meetingDates(b).length?"\nகூட்ட நாட்கள்: "+meetingDates(b).join(", "):"");
    try{await navigator.clipboard.writeText(txt);$("#d-msg").textContent="Copy ஆனது ✓";}catch(e){$("#d-msg").textContent=txt;}};
  const del=$("#d-del");if(del)del.onclick=async()=>{if(!confirm("இந்த கிளையை நீக்கவா?"))return;
    try{await deleteBranch(b.id);renderList();show("list");}catch(e){$("#d-msg").textContent=e.message;}};
}
function memberFields(m,i,positions=POSITIONS){
  m=m||{};const f=(k,label,type="text")=>`<label>${label}<input data-m="${i}" data-k="${k}" type="${type}" value="${esc(m[k]||"")}"></label>`;
  return `<fieldset><legend>${i+1}. ${positions[i]}</legend><div class="cols">
    ${f("name","பெயர்")}${f("mobile","Mobile","tel")}${f("age","வயது","number")}
    <label>பாலினம்<select data-m="${i}" data-k="gender"><option value="">—</option>
      ${["ஆண்","பெண்","மற்றவை"].map(g=>`<option ${m.gender===g?"selected":""}>${g}</option>`).join("")}</select></label>
    ${f("occupation","தொழில் / கல்வி")}${f("voter_id","Voter ID")}${f("aadhaar","Aadhaar எண்")}<label>இரத்தப் பிரிவு<select data-m="${i}" data-k="blood_group"><option value="">—</option>${["A+","A-","B+","B-","AB+","AB-","O+","O-"].map(g=>`<option ${m.blood_group===g?"selected":""}>${g}</option>`).join("")}</select></label></div>${f("note","குறிப்பு")}</fieldset>`;
}
function renderForm(b,reconduct){
  if(!canEdit()||(b&&!canEditDistrict(b.district)))return;
  const isNew=!b;
  b=b?JSON.parse(JSON.stringify(b)):{id:"new"+Date.now(),district:me.district||DISTRICTS[0][0],branch_no:"",area_committee:"",branch_name:"",terms:[]};
  const term=reconduct?{date:new Date().toISOString().slice(0,10),members:cur(b).members}
                      :(b.terms[b.terms.length-1]||{date:new Date().toISOString().slice(0,10),members:[]});
  $("#view-form").innerHTML=`<button class="btn ghost" data-back>← பின்</button>
   <form id="branch-form" class="card glass" style="margin-top:12px">
   <h1>${isNew?"புதிய கிளை":reconduct?"மீண்டும் கிளை நடத்து":"கிளை திருத்து"}</h1>
   <div class="cols">
   <label>மாவட்டம்<select id="f-district" ${(me.role==="admin"||me.role==="state-leader")?"":"disabled"}>
     ${DISTRICTS.map(d=>`<option ${d[0]===b.district?"selected":""}>${d[0]}</option>`).join("")}</select></label>
   <label>கிளை எண் (தானாக உருவாகும்)<input id="f-no" readonly value="${esc(isNew?nextUnitNo(b.district):b.branch_no)}"></label>
   <label>பகுதிக்குழு<input id="f-area" value="${esc(b.area_committee)}"></label>
   <label>கிளை பெயர்<input id="f-name" required value="${esc(b.branch_name)}"></label>
   <label>கிளை நடத்திய நாள்<input id="f-date" type="date" required value="${esc(term.date)}"></label></div>
   <label>கிளை கூட்ட நாட்கள் (ஒவ்வொரு வரியிலும் ஒரு நாள், YYYY-MM-DD — விருப்பம்)<textarea id="f-meetings" rows="3" placeholder="2026-12-20">${esc(meetingDates(b).join("\n"))}</textarea></label>
   ${POSITIONS.map((_,i)=>memberFields(term.members[i],i)).join("")}
   <button class="btn primary big" type="submit">சேமி</button><p class="err" id="f-msg"></p></form>`;
  show("form");bindBack();
  if(isNew)$("#f-district").onchange=()=>{$("#f-no").value=nextUnitNo($("#f-district").value);};
  $("#branch-form").onsubmit=async e=>{e.preventDefault();
    const members=POSITIONS.map((_,i)=>{const o={};document.querySelectorAll(`[data-m="${i}"]`).forEach(inp=>o[inp.dataset.k]=inp.value.trim());return o;});
    const newTerm={date:$("#f-date").value,members};
    if(reconduct||isNew)b.terms.push(newTerm);else b.terms[b.terms.length-1]=newTerm;
    try{b.meeting_dates=parseMeetingDates($("#f-meetings").value);}
    catch(err){$("#f-msg").textContent=err.message;return;}
    b.district=$("#f-district").value;/* branch_no automated in saveBranch, never typed */
    b.area_committee=$("#f-area").value.trim();b.branch_name=$("#f-name").value.trim();
    try{await saveBranch(b);renderList();show("list");}catch(err){$("#f-msg").textContent=err.message;}};
}
const MEMBERSHIP=[["அரியலூர்","Ariyalur",21000],["செங்கல்பட்டு","Chengalpattu",36000],["வட சென்னை","Chennai North",32000],["மத்திய சென்னை","Chennai Central",28500],["தென் சென்னை","Chennai South",31000],["கோயம்புத்தூர்","Coimbatore",78900],["கடலூர்","Cuddalore",38000],["தர்மபுரி","Dharmapuri",34500],["திண்டுக்கல்","Dindigul",44000],["ஈரோடு","Erode",37000],["கள்ளக்குறிச்சி","Kallakurichi",31000],["காஞ்சிபுரம்","Kancheepuram",33000],["கன்னியாகுமரி","Kanniyakumari",39000],["கரூர்","Karur",25000],["கிருஷ்ணகிரி","Krishnagiri",32000],["மதுரை மாநகரம்","Madurai",42000],["மதுரை புறநகர்","Madurai Suburban",35000],["மயிலாடுதுறை","Mayiladuthurai",22500],["நாகப்பட்டினம்","Nagapattinam",29000],["நாமக்கல்","Namakkal",29500],["நீலகிரி","Nilgiris",18000],["பெரம்பலூர்","Perambalur",19500],["புதுக்கோட்டை","Pudukkottai",33500],["ராமநாதபுரம்","Ramanathapuram",28000],["ராணிப்பேட்டை","Ranipet",25500],["சேலம்","Salem",61200],["சிவகங்கை","Sivaganga",27500],["தென்காசி","Tenkasi",28000],["தஞ்சாவூர்","Thanjavur",48500],["தேனி","Theni",26000],["தூத்துக்குடி","Thoothukudi",41000],["திருச்சி","Tiruchirappalli",65100],["திருநெல்வேலி","Tirunelveli",54300],["திருப்பத்தூர்","Tirupathur",24000],["திருப்பூர்","Tiruppur",46000],["திருவள்ளூர்","Tiruvallur",31500],["திருவண்ணாமலை","Tiruvannamalai",39000],["திருவாரூர்","Tiruvarur",31000],["வேலூர்","Vellore",52100],["விழுப்புரம்","Viluppuram",40500],["விருதுநகர்","Virudhunagar",34000]];

/* ---------- membership: district-wise list (from TnDyfi file) + form ---------- */
function renderMembership(){
  setActiveTab("membership");
  const total=MEMBERSHIP.reduce((s,d)=>s+d[2],0);
  $("#view-membership").innerHTML=`
   <div class="row between"><h1>உறுப்பினர் பதிவு</h1></div>
   <p class="sub">மாவட்ட வாரியாக உறுப்பினர் பட்டியல் · ${MEMBERSHIP.length} மாவட்டங்கள் · மொத்தம் <b>${total.toLocaleString("en-IN")}</b> உறுப்பினர்கள்</p>
   <div class="toolbar card neo"><input id="mq" type="search" placeholder="தேடுக: மாவட்டம்"></div>
   <div id="m-list" class="grid"></div>
   <form id="member-form" class="card glass" style="margin-top:16px">
     <h2>புதிய உறுப்பினர் பதிவு</h2>
     <label>பெயர்<input id="mf-name" required></label>
     <label>Mobile<input id="mf-mobile" required inputmode="tel"></label>
     <label>மாவட்டம்<select id="mf-district">${DISTRICTS.map(d=>`<option>${d[0]}</option>`).join("")}</select></label>
     <label>வயது<input id="mf-age" type="number" min="10" max="60"></label>
     <button class="btn primary big">பதிவு செய்</button>
     <p class="err" id="mf-msg" role="alert"></p>
   </form>`;
  show("membership");
  const draw=()=>{const q=$("#mq").value.trim().toLowerCase();
    const list=MEMBERSHIP.filter(d=>!q||d[0].includes(q)||d[1].toLowerCase().includes(q));
    $("#m-list").innerHTML=list.map(d=>`<article class="card neo branch"><span class="chip">${esc(d[1])}</span>
      <h3>${esc(d[0])}</h3><div>உறுப்பினர்கள்: <b>${d[2].toLocaleString("en-IN")}</b></div></article>`).join("")
      ||'<p class="empty">மாவட்டம் இல்லை.</p>';};
  $("#mq").oninput=draw;draw();
  $("#member-form").onsubmit=async e=>{e.preventDefault();
    const row={name:$("#mf-name").value.trim(),mobile:$("#mf-mobile").value.trim(),
      district:$("#mf-district").value,age:$("#mf-age").value||"",created_at:new Date().toISOString()};
    try{
      if(DEMO){const d=demoLoad();d.members=d.members||[];d.members.push(row);demoSave(d);}
      else await db.collection("members").add(row);
      $("#mf-msg").textContent="நன்றி தோழர்! உறுப்பினர் பதிவு சேமிக்கப்பட்டது ✓";e.target.reset();
    }catch(err){$("#mf-msg").textContent="சேமிக்க முடியவில்லை: "+err.message;}};
}
/* ---------- committee views ---------- */
const filledCount=c=>(c.members||[]).filter(m=>m&&m.name).length;
function setActiveTab(tab){currentTab=tab;document.querySelectorAll("[data-tab]").forEach(b=>b.classList.toggle("active",b.dataset.tab===tab));}
function goTab(tab){if(tab==="membership"){renderMembership();}else if(tab==="branches"){setActiveTab("branches");renderList();show("list");}else renderCommitteeList(tab);}
function renderCommitteeList(type){
  const cfgC=COMMITTEES[type];setActiveTab(type);
  $("#view-committee-list").innerHTML=`
   <div class="row between"><h1>${cfgC.title}</h1>
   ${canCreateCommittee()?`<button class="btn primary" id="c-add">+ புதிய ${cfgC.short}</button>`:""}</div>
   <p class="sub">${cfgC.positions.length} பொறுப்புகள் · ${me.role==="admin"?"Admin: முழு திருத்தம் + நீக்கம்":canCreateCommittee()?"உங்கள் மாவட்டத்தை நிரப்பி திருத்தலாம்":"பார்க்க மட்டும் (view only)"}</p>
   <div class="toolbar card neo">
     <input id="cq" type="search" placeholder="தேடுக: குழு பெயர் / மாவட்டம் / பெயர் / mobile">
     ${canViewAll()?`<select id="c-district-filter"><option value="">எல்லா மாவட்டங்களும்</option>${DISTRICTS.map(d=>`<option>${d[0]}</option>`).join("")}</select>`:""}
     <button class="btn ghost" id="c-csv">CSV download</button>
   </div>
   ${committeeErr[type]?`<p class="err">${esc(committeeErr[type])}</p>`:""}
   <p class="sub" id="c-count"></p><div id="c-list" class="grid"></div>
   <p class="empty" id="c-empty" hidden></p>`;
  show("committee-list");
  const draw=()=>{
    const q=$("#cq").value.trim().toLowerCase();
    const df=canViewAll()?$("#c-district-filter").value:"";
    const list=committees[type].filter(c=>(!df||c.district===df)&&(!q||JSON.stringify(c).toLowerCase().includes(q)));
    $("#c-count").textContent=list.length+" "+cfgC.short+" பதிவுகள்";
    $("#c-empty").hidden=list.length>0;
    $("#c-empty").textContent=canCreateCommittee()?"பதிவுகள் இல்லை. \"+ புதிய "+cfgC.short+"\" அழுத்தி சேர்க்கவும்.":"பதிவுகள் இல்லை.";
    $("#c-list").innerHTML=list.map(c=>`<article class="card neo branch" data-copen="${esc(c.id)}">
      <span class="chip">${esc(c.district)}</span> <span class="chip">${filledCount(c)}/${cfgC.positions.length} நிரப்பப்பட்டது</span>
      <h3>${esc(c.committee_name)}</h3>
      <div class="sub">${c.formed_date?"அமைத்த நாள்: "+esc(c.formed_date)+"<br>":""}</div>
      <div>தலைவர்: <b>${esc((c.members[0]||{}).name||"—")}</b><br>செயலாளர்: <b>${esc((c.members[1]||{}).name||"—")}</b></div></article>`).join("");
    document.querySelectorAll("[data-copen]").forEach(el=>el.onclick=()=>renderCommitteeDetail(type,el.dataset.copen));
  };
  $("#cq").oninput=draw;
  if(canViewAll())$("#c-district-filter").onchange=draw;
  $("#c-csv").onclick=()=>downloadCommitteeCsv(type);
  const add=$("#c-add");if(add)add.onclick=()=>renderCommitteeForm(type,null);
  draw();
}
function renderCommitteeDetail(type,id){
  const cfgC=COMMITTEES[type];
  const c=committees[type].find(x=>String(x.id)===String(id));if(!c)return;
  $("#view-committee-detail").innerHTML=`<button class="btn ghost" id="c-back">← ${cfgC.title}</button>
   <div class="card glass" style="margin-top:12px"><span class="chip">${esc(c.district)}</span>
   <span class="chip">${filledCount(c)}/${cfgC.positions.length} நிரப்பப்பட்டது</span>
   <h1>${esc(c.committee_name)}</h1>
   ${c.formed_date?`<p class="sub">அமைத்த நாள்: ${esc(c.formed_date)}</p>`:""}
   ${cfgC.positions.map((_,i)=>memberHtml((c.members||[])[i],i,cfgC.positions)).join("")}
   <div class="actions">
     ${canEditCommittee(c.district)?'<button class="btn primary" id="c-edit">திருத்து</button>':""}
     <button class="btn ghost" id="c-copy">விவரம் copy</button>
     ${me.role==="admin"?'<button class="btn danger" id="c-del">நீக்கு (Admin)</button>':""}
   </div><p class="err" id="c-msg"></p></div>`;
  show("committee-detail");
  $("#c-back").onclick=()=>renderCommitteeList(type);
  const ed=$("#c-edit");if(ed)ed.onclick=()=>renderCommitteeForm(type,c);
  $("#c-copy").onclick=async()=>{const txt=`${c.committee_name} (${c.district})\n`+
    cfgC.positions.map((p,i)=>{const m=(c.members||[])[i];return m&&m.name?`${i+1}. ${p}: ${m.name} ${m.mobile||""}`:"";}).filter(Boolean).join("\n");
    try{await navigator.clipboard.writeText(txt);$("#c-msg").textContent="Copy ஆனது ✓";}catch(e){$("#c-msg").textContent=txt;}};
  const del=$("#c-del");if(del)del.onclick=async()=>{if(!confirm("இந்த பதிவை நீக்கவா?"))return;
    try{await deleteCommittee(type,c.id);renderCommitteeList(type);}catch(e){$("#c-msg").textContent=e.message;}};
}
function renderCommitteeForm(type,existing){
  const cfgC=COMMITTEES[type];
  if(existing&&!canEditCommittee(existing.district))return;
  if(!existing&&!canCreateCommittee())return;
  const isNew=!existing;
  const c=existing?JSON.parse(JSON.stringify(existing))
    :{id:"new"+Date.now(),district:me.district||DISTRICTS[0][0],committee_name:"",formed_date:new Date().toISOString().slice(0,10),members:[]};
  if(isNew&&type==="district")c.committee_name=c.district+" மாவட்டக் குழு";
  $("#view-committee-form").innerHTML=`<button class="btn ghost" id="c-back">← பின்</button>
   <form id="committee-form" class="card glass" style="margin-top:12px">
   <h1>${isNew?"புதிய "+cfgC.title:cfgC.short+" திருத்து"}</h1>
   <div class="cols">
   <label>மாவட்டம்<select id="cf-district" ${me.role==="admin"?"":"disabled"}>
     ${DISTRICTS.map(d=>`<option ${d[0]===c.district?"selected":""}>${d[0]}</option>`).join("")}</select></label>
   <label>${cfgC.nameLabel}<input id="cf-name" required value="${esc(c.committee_name)}"></label>
   <label>அமைத்த நாள்<input id="cf-date" type="date" value="${esc(c.formed_date||"")}"></label></div>
   ${cfgC.positions.map((_,i)=>memberFields((c.members||[])[i],i,cfgC.positions)).join("")}
   <button class="btn primary big" type="submit">சேமி</button><p class="err" id="cf-msg"></p></form>`;
  show("committee-form");
  $("#c-back").onclick=()=>existing?renderCommitteeDetail(type,c.id):renderCommitteeList(type);
  if(isNew&&type==="district")$("#cf-district").onchange=()=>{$("#cf-name").value=$("#cf-district").value+" மாவட்டக் குழு";};
  $("#committee-form").onsubmit=async e=>{e.preventDefault();
    c.members=cfgC.positions.map((position,i)=>{const o={position};
      document.querySelectorAll(`[data-m="${i}"]`).forEach(inp=>o[inp.dataset.k]=inp.value.trim());return o;});
    c.district=$("#cf-district").value;c.committee_name=$("#cf-name").value.trim();c.formed_date=$("#cf-date").value;
    try{await saveCommittee(type,c);renderCommitteeList(type);}catch(err){$("#cf-msg").textContent=err.message;}};
}
function downloadCommitteeCsv(type){
  const cfgC=COMMITTEES[type];
  const rows=[["district","committee_name","formed_date","position","name","mobile","age","gender","occupation","voter_id","aadhaar","blood_group","note"]];
  committees[type].forEach(c=>cfgC.positions.forEach((p,i)=>{const m=(c.members||[])[i];
    if(m&&m.name)rows.push([c.district,c.committee_name,c.formed_date||"",p,m.name,m.mobile,m.age,m.gender,m.occupation,m.voter_id||"",m.aadhaar||"",m.blood_group||"",m.note]);}));
  const csv="\ufeff"+rows.map(r=>r.map(x=>`"${String(x??"").replace(/"/g,'""')}"`).join(",")).join("\n");
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));
  a.download="dyfi-"+COMMITTEES[type].collection+".csv";a.click();URL.revokeObjectURL(a.href);
}
async function renderUsers(){
  await loadUsers();
  $("#view-users").innerHTML=`<button class="btn ghost" data-back>← பின்</button>
   <div class="card glass" style="margin-top:12px"><h1>பயனர்கள் (${users.length})</h1>
   ${DEMO?'<p class="sub">Demo: கீழே புதிய demo user சேர்க்கலாம். Real app-ல் 100 கணக்குகள் (Admin 1 + மாவட்டம் 82 + மாநில தலைவர்கள் 6 + மாநிலக் குழு 10 + மற்றவர் 1) Firebase-ல் உருவாக்கப்படும் (README-FIREBASE.md).</p>':
          '<p class="sub">புதிய கணக்கு கீழே உருவாக்கலாம். வேறொருவர் password reset: Firebase Console → Authentication, அல்லது scripts/create-users-firebase.mjs (README-FIREBASE.md).</p>'}
   <div style="overflow:auto"><table><tr><th>Username</th><th>Role</th><th>மாவட்டம்</th><th>நிலை</th><th></th></tr>
   ${users.map((u,i)=>`<tr><td>${esc(u.username)}</td><td>${esc(roleLabel(u.role))}</td><td>${esc(u.district||"—")}</td>
     <td>${u.active?"✅ active":"⛔ off"}</td>
     <td>${u.username!=="admin"?`<button class="btn ghost sm" data-toggle="${i}">${u.active?"Deactivate":"Activate"}</button>
     ${DEMO?`<button class="btn ghost sm" data-reset="${i}">Password reset</button>`:""}`:""}</td></tr>`).join("")}
   </table></div>
   ${`<h2>புதிய user</h2><div class="cols">
     <label>Username<input id="nu-user"></label><label>Password<input id="nu-pass"></label>
     <label>Role<select id="nu-role">${Object.keys(ROLE_LABELS).map(r=>`<option value="${r}">${ROLE_LABELS[r]}</option>`).join("")}</select></label>
     <label>மாவட்டம்<select id="nu-district">${DISTRICTS.map(d=>`<option>${d[0]}</option>`).join("")}</select></label></div>
     <button class="btn primary" id="nu-add">சேர்</button>`}
   <p class="err" id="u-msg"></p></div>`;
  show("users");bindBack();
  document.querySelectorAll("[data-toggle]").forEach(btn=>btn.onclick=async()=>{
    const u=users[+btn.dataset.toggle];
    if(DEMO){const d=demoLoad();const x=d.users.find(y=>y.username===u.username);x.active=!x.active;demoSave(d);}
    else{try{await db.collection("profiles").doc(u.id).update({active:!u.active});}
      catch(e){$("#u-msg").textContent=e.message;return;}}
    renderUsers();});
  document.querySelectorAll("[data-reset]").forEach(btn=>btn.onclick=()=>{
    const u=users[+btn.dataset.reset];const p=prompt(u.username+" புதிய password:");
    if(!p)return;const d=demoLoad();d.users.find(y=>y.username===u.username).password=p;demoSave(d);
    $("#u-msg").textContent="Password மாற்றப்பட்டது ✓";});
  const nuRole=$("#nu-role"),nuDist=$("#nu-district");
  const syncNu=()=>{nuDist.disabled=!(nuRole.value==="president"||nuRole.value==="secretary");};
  nuRole.onchange=syncNu;syncNu();
  const add=$("#nu-add");if(add)add.onclick=async()=>{
    const username=$("#nu-user").value.trim(),password=$("#nu-pass").value,role=$("#nu-role").value;
    const district=(role==="president"||role==="secretary")?$("#nu-district").value:"";
    if(!username||password.length<6){$("#u-msg").textContent="Username + 6+ எழுத்து password வேண்டும்";return;}
    if(users.some(u=>u.username===username)){$("#u-msg").textContent="Username ஏற்கனவே உள்ளது";return;}
    try{
      if(DEMO){const d=demoLoad();d.users.push({username,password,role,district,active:true});demoSave(d);}
      else{/* secondary app so admin stays signed in */
        const sec=firebase.initializeApp(FB,"secondary-"+Date.now());
        try{const cred=await sec.auth().createUserWithEmailAndPassword(username+"@app.dyfitamilnadu.org",password);
          await db.collection("profiles").doc(cred.user.uid).set({username,role,district,active:true});
          await sec.auth().signOut();}
        finally{await sec.delete();}}
      renderUsers();
    }catch(e){$("#u-msg").textContent=e.message;}};
}
function bindBack(){document.querySelectorAll("[data-back]").forEach(b=>b.onclick=()=>{const v=b.closest("section")?.id;goTab(v==="view-users"||v==="view-pass"?currentTab:"branches");});}
function downloadCsv(){
  const rows=[["district","branch_no","area_committee","branch_name","date","position","name","mobile","age","gender","occupation","voter_id","aadhaar","blood_group","note","meeting_dates"]];
  branches.forEach(b=>{const t=cur(b);t.members.forEach((m,i)=>{if(m.name)rows.push(
    [b.district,b.branch_no,b.area_committee,b.branch_name,t.date,POSITIONS[i],m.name,m.mobile,m.age,m.gender,m.occupation,m.voter_id||"",m.aadhaar||"",m.blood_group||"",m.note,meetingDates(b).join("; ")]);});});
  const csv="\ufeff"+rows.map(r=>r.map(c=>`"${String(c??"").replace(/"/g,'""')}"`).join(",")).join("\n");
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));
  a.download="dyfi-branches.csv";a.click();URL.revokeObjectURL(a.href);
}

/* ---------- wire ---------- */
$("#demo-banner").hidden=!DEMO;
$("#btn-login").onclick=async()=>{try{await login($("#login-user").value.trim(),$("#login-pass").value);
  await loadBranches();await loadCommittees("district");await loadCommittees("intermediate");
  const df=$("#district-filter");
  if(canViewAll()){df.hidden=false;df.innerHTML='<option value="">எல்லா மாவட்டங்களும்</option>'+DISTRICTS.map(d=>`<option>${d[0]}</option>`).join("");}
  renderCommitteeList("district");}catch(e){$("#login-err").textContent=e.message;}};
$("#login-pass").addEventListener("keydown",e=>{if(e.key==="Enter")$("#btn-login").click();});
$("#btn-logout").onclick=async()=>{if(!DEMO)await auth.signOut();me=null;branches=[];committees={district:[],intermediate:[]};setActiveTab("district");show("login");};
document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>goTab(b.dataset.tab));
$("#q").oninput=renderList;$("#district-filter").onchange=renderList;
$("#btn-add").onclick=()=>renderForm(null,false);
$("#btn-csv").onclick=downloadCsv;
$("#btn-users").onclick=renderUsers;
$("#btn-pass").onclick=()=>show("pass");
document.querySelector('#view-pass [data-back]').onclick=()=>goTab(currentTab);
$("#btn-changepass").onclick=async()=>{const p=$("#new-pass").value;
  if(p.length<6||p!==$("#new-pass2").value){$("#pass-msg").textContent="Password 6+ எழுத்து, இரண்டும் ஒன்றாக இருக்க வேண்டும்";return;}
  try{if(DEMO){const d=demoLoad();d.users.find(u=>u.username===me.username).password=p;demoSave(d);}
    else await auth.currentUser.updatePassword(p);
    $("#pass-msg").textContent="Password மாற்றப்பட்டது ✓";}
  catch(e){$("#pass-msg").textContent=e.code==="auth/requires-recent-login"?"மீண்டும் login செய்து முயற்சிக்கவும்":e.message;}};
show("login");
