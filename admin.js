"use strict";
/* DYFI website daily-update CMS admin.
   Login: admin / state-leader only. Posts -> Firestore `posts`,
   website (dyfitamilnadu.org) latest section + press page-la theriyum.
   Config empty-na DEMO mode (localStorage, indha browser mattum). */
const cfg=(window.DYFI_CONFIG||{}).FIREBASE_CONFIG||{};
const DEMO=!(cfg.apiKey&&window.firebase);
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const LABELS={news:"செய்தி",press:"பத்திரிகை அறிக்கை",event:"நிகழ்ச்சி",campaign:"இயக்கம்",video:"காணொளி"};
let me=null,posts=[],editingId=null,db=null,auth=null,storage=null,uploading=false;
const store=(()=>{try{localStorage.setItem("__t","1");localStorage.removeItem("__t");return localStorage}catch(e){const m={};return{getItem:k=>(k in m?m[k]:null),setItem:(k,v)=>{m[k]=String(v)}}}})();

if(DEMO){$("#demo-banner").hidden=false}
else{firebase.initializeApp(cfg);auth=firebase.auth();db=firebase.firestore();storage=firebase.storage()}

async function login(username,password){
  if(DEMO){
    const ok=(username==="admin"&&password==="admin123")||(username==="state-leader-1"&&password==="demo123");
    if(!ok)throw new Error("Demo: admin/admin123 illa state-leader-1/demo123 use pannunga");
    me={username,role:username==="admin"?"admin":"state-leader"};return;
  }
  const email=username.includes("@")?username:username+"@app.dyfitamilnadu.org";
  const cred=await auth.signInWithEmailAndPassword(email,password).catch(()=>{throw new Error("பயனர் பெயர் / கடவுச்சொல் தவறு")});
  const snap=await db.collection("profiles").doc(cred.user.uid).get();
  const p=snap.exists?snap.data():null;
  if(!p||!p.active||!["admin","state-leader"].includes(p.role)){
    await auth.signOut();
    throw new Error("Indha panel Admin / மாநில தலைவர்கள் mattum dhaan");
  }
  me={username:p.username,role:p.role};
}
async function loadPosts(){
  if(DEMO){posts=JSON.parse(store.getItem("dyfi_posts_demo")||"[]")}
  else{
    const snap=await db.collection("posts").limit(100).get();
    posts=[];snap.forEach(d=>posts.push({id:d.id,...d.data()}));
  }
  posts.sort((a,b)=>String(b.date||"").localeCompare(String(a.date||"")));
  renderList();
}
function demoSave(){store.setItem("dyfi_posts_demo",JSON.stringify(posts))}
async function savePost(data){
  if(DEMO){
    if(editingId){const i=posts.findIndex(p=>p.id===editingId);posts[i]={...posts[i],...data}}
    else posts.unshift({id:"demo"+Date.now(),...data});
    demoSave();
  }else if(editingId){
    await db.collection("posts").doc(editingId).update({...data,updated_at:firebase.firestore.FieldValue.serverTimestamp()});
  }else{
    await db.collection("posts").add({...data,created_at:firebase.firestore.FieldValue.serverTimestamp(),updated_at:firebase.firestore.FieldValue.serverTimestamp(),author:me.username});
  }
}
async function deletePost(id){
  if(DEMO){posts=posts.filter(p=>p.id!==id);demoSave()}
  else await db.collection("posts").doc(id).delete();
}
async function togglePublish(p){
  if(DEMO){p.published=!p.published;demoSave()}
  else await db.collection("posts").doc(p.id).update({published:!p.published,updated_at:firebase.firestore.FieldValue.serverTimestamp()});
  await loadPosts();
}
function renderList(){
  $("#post-list").innerHTML=posts.length?posts.map(p=>`
   <article class="card glass" style="margin-bottom:12px">
     <span class="chip">${esc(LABELS[p.category]||p.category)}</span>
     <span class="chip">${p.published?"✅ Published":"📝 Draft"}</span>
     <span class="sub">${esc(p.date||"")}</span>
     <h3 style="margin:.4em 0">${esc(p.title)}</h3>
     ${p.image_url?`<img src="${esc(p.image_url)}" alt="" style="max-width:100%;border-radius:14px">`:""}
     <p style="white-space:pre-line">${esc(p.body||"")}</p>
     <div class="actions">
       <button class="btn ghost sm" data-edit="${esc(p.id)}">திருத்து</button>
       <button class="btn ghost sm" data-toggle="${esc(p.id)}">${p.published?"Draft aakku":"Publish pannu"}</button>
       <button class="btn danger sm" data-del="${esc(p.id)}">நீக்கு</button>
     </div>
   </article>`).join(""):'<p class="empty">Posts illa. Mela form-la pudhu post podunga.</p>';
  document.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>startEdit(b.dataset.edit));
  document.querySelectorAll("[data-toggle]").forEach(b=>b.onclick=()=>togglePublish(posts.find(p=>p.id===b.dataset.toggle)));
  document.querySelectorAll("[data-del]").forEach(b=>b.onclick=async()=>{
    if(!confirm("Indha post-a neekkava?"))return;
    await deletePost(b.dataset.del);await loadPosts();
  });
}
function startEdit(id){
  const p=posts.find(x=>x.id===id);if(!p)return;
  editingId=id;
  $("#f-title").value=p.title||"";$("#f-body").value=p.body||"";
  $("#f-category").value=p.category||"news";var fv=$("#f-video");if(fv)fv.value=p.video_url||"";$("#f-date").value=p.date||"";
  $("#f-image").value=p.image_url||"";showPreview(p.image_url||"");$("#f-published").checked=!!p.published;
  $("#form-title").textContent="Post திருத்து";$("#btn-save").textContent="Save pannu";
  window.scrollTo({top:0,behavior:"smooth"});
}
function showPreview(url){const img=$("#f-preview");if(url){img.src=url;img.hidden=false}else{img.removeAttribute("src");img.hidden=true}}
$("#f-file").onchange=()=>{
  const file=$("#f-file").files[0];if(!file)return;
  if(DEMO||!storage){$("#upload-msg").textContent="⚠️ DEMO mode-la photo upload varaadhu — URL podunga";return}
  if(!file.type.startsWith("image/")){$("#upload-msg").textContent="Photo file mattum dhaan podalam";return}
  const safe=file.name.replace(/[^A-Za-z0-9._-]/g,"_");
  const ref=storage.ref("posts/"+Date.now()+"-"+safe);
  uploading=true;$("#btn-save").disabled=true;
  const task=ref.put(file,{contentType:file.type});
  task.on("state_changed",
    s=>{$("#upload-msg").textContent="Upload aagudhu… "+Math.round(s.bytesTransferred/s.totalBytes*100)+"%" },
    e=>{uploading=false;$("#btn-save").disabled=false;$("#upload-msg").textContent="Upload error: "+e.message},
    async()=>{try{const url=await task.snapshot.ref.getDownloadURL();$("#f-image").value=url;showPreview(url);$("#upload-msg").textContent="✅ Photo upload aachu"}catch(e){$("#upload-msg").textContent="Upload error: "+e.message}uploading=false;$("#btn-save").disabled=false});
};
$("#f-image").oninput=()=>showPreview($("#f-image").value.trim());
function resetForm(){
  editingId=null;$("#post-form").reset();showPreview("");$("#upload-msg").textContent="";
  $("#f-date").value=new Date().toISOString().slice(0,10);
  $("#f-published").checked=true;
  $("#form-title").textContent="புதிய post";$("#btn-save").textContent="Post podu";
}
$("#btn-login").onclick=async()=>{
  $("#login-err").textContent="";
  try{
    await login($("#login-user").value.trim(),$("#login-pass").value);
    $("#view-login").hidden=true;$("#view-admin").hidden=false;$("#userbox").hidden=false;
    $("#who").textContent=me.username+" ("+(me.role==="admin"?"Admin":"மாநில தலைவர்")+")";
    resetForm();await loadPosts();
  }catch(e){$("#login-err").textContent=e.message}
};
$("#btn-logout").onclick=async()=>{if(auth)await auth.signOut();location.reload()};
$("#btn-cancel").onclick=resetForm;
$("#post-form").onsubmit=async(ev)=>{
  ev.preventDefault();$("#form-msg").textContent="";
  if(uploading){$("#form-msg").textContent="Photo upload mudiyattum, konjam wait pannunga";return}
  const data={
    title:$("#f-title").value.trim(),
    body:$("#f-body").value.trim(),
    category:$("#f-category").value,video_url:(($("#f-video")||{}).value||"").trim(),
    date:$("#f-date").value,
    image_url:$("#f-image").value.trim(),
    published:$("#f-published").checked
  };
  if(!data.title){$("#form-msg").textContent="தலைப்பு venum";return}
  try{
    await savePost(data);resetForm();await loadPosts();
    $("#form-msg").textContent=data.published?"✅ Published — website-la theriyum":"📝 Draft save aachu";
  }catch(e){$("#form-msg").textContent="Error: "+e.message+" (Firestore rules publish panniyacha paarunga)"}
};
