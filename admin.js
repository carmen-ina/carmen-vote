(() => {
const URL = window.SUPABASE_URL || (typeof SUPABASE_URL !== "undefined" ? SUPABASE_URL : "");
const KEY = window.SUPABASE_ANON_KEY || (typeof SUPABASE_ANON_KEY !== "undefined" ? SUPABASE_ANON_KEY : "");
let sb, table="voting_events", editingId=null;

const C = {
voting_events:{label:"VOTING",title:"Voting events",fields:[
["title","Title","text",1],["award_name","Award name","text"],["platform","Platform","text"],["description","Description","textarea"],
["image_url","Image URL","url"],["start_date","Start date","date"],["end_date","End date","date"],
["status","Status","select",0,["upcoming","active","ended"]],["voting_url","Voting URL","url"],
["priority","Priority","select",0,["high","normal","low"]]]},
voting_tutorials:{label:"TUTORIALS",title:"Voting tutorials",fields:[
["voting_event_id","Voting event ID","text"],["step_number","Step number","number"],["step_title","Step title","text"],
["instructions","Instructions","textarea"],["image_url","Image URL","url"]]},
schedule:{label:"SCHEDULE",title:"Schedule",fields:[
["event_name","Event name","text",1],["platform","Platform","text"],["start_date","Start date","date"],
["end_date","End date","date"],["status","Status","select",0,["upcoming","active","ended"]]]},
results:{label:"RESULTS",title:"Results",fields:[
["voting_event_id","Voting event ID","text"],["title","Title","text"],["description","Description","textarea"],
["winner_name","Winner name","text"],["vote_count","Vote count","number"]]},
updates:{label:"UPDATES",title:"Updates",fields:[
["title","Title","text",1],["update_type","Update type","text"],["description","Description","textarea"],["image_url","Image URL","url"]]}
};

const $=id=>document.getElementById(id);
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function notice(t,ok=false){$("actionMsg").textContent=t;$("actionMsg").className="message "+(ok?"ok":"error")}

function renderForm(row={}){
 const f=C[table].fields;
 $("formArea").innerHTML=f.map(([k,l,t,req,opts])=>{
  const v=row[k]??"";
  if(t==="textarea")return `<label>${esc(l)}${req?" *":""}<textarea data-field="${k}" ${req?"required":""}>${esc(v)}</textarea></label>`;
  if(t==="select")return `<label>${esc(l)}<select data-field="${k}"><option value="">Select…</option>${opts.map(o=>`<option ${v===o?"selected":""}>${o}</option>`).join("")}</select></label>`;
  return `<label>${esc(l)}${req?" *":""}<input data-field="${k}" type="${t}" value="${esc(v)}" ${req?"required":""}></label>`;
 }).join("");
}

async function load(){
 const cfg=C[table]; $("tableLabel").textContent=cfg.label;$("tableTitle").textContent=cfg.title;
 renderForm();editingId=null;$("saveBtn").textContent="Add record";$("cancelBtn").classList.add("hidden");
 const {data,error}=await sb.from(table).select("*").order("created_at",{ascending:false});
 if(error){$("records").innerHTML=`<div class="empty">${esc(error.message)}</div>`;return}
 $("count").textContent=`${data.length} record${data.length===1?"":"s"}`;
 $("records").innerHTML=data.length?data.map(r=>{
  const preview=cfg.fields.slice(0,3).map(([k,l])=>r[k]?`<div><b>${esc(l)}:</b> ${esc(r[k])}</div>`:"").join("");
  return `<article class="record"><div>${preview||"ID: "+esc(r.id)}</div>
  <div class="record-actions"><button class="secondary edit" data-id="${r.id}">Edit</button>
  <button class="danger delete" data-id="${r.id}">Delete</button></div></article>`;
 }).join(""):`<div class="empty">No records yet.</div>`;
 $("records").querySelectorAll(".edit").forEach(b=>b.onclick=()=>edit(b.dataset.id,data));
 $("records").querySelectorAll(".delete").forEach(b=>b.onclick=()=>remove(b.dataset.id));
}

function edit(id,data){const r=data.find(x=>String(x.id)===String(id));if(!r)return;editingId=id;renderForm(r);$("saveBtn").textContent="Save changes";$("cancelBtn").classList.remove("hidden");window.scrollTo({top:document.body.scrollHeight,behavior:"smooth"})}

async function remove(id){
 if(!confirm("Delete this record?"))return;
 const {error}=await sb.from(table).delete().eq("id",id);
 if(error)notice(error.message);else{notice("Record deleted.",true);load()}
}

async function save(){
 const p={};let ok=true;
 document.querySelectorAll("#formArea [data-field]").forEach(e=>{if(e.required&&!e.value.trim())ok=false;if(e.value!=="")p[e.dataset.field]=e.value});
 if(!ok){notice("Please fill the required fields.");return}
 ["step_number","vote_count"].forEach(k=>{if(k in p)p[k]=Number(p[k])});
 const r=editingId?await sb.from(table).update(p).eq("id",editingId):await sb.from(table).insert(p);
 if(r.error)notice(r.error.message);else{notice(editingId?"Changes saved.":"Record added.",true);load()}
}

function showAdmin(){ $("loginView").classList.add("hidden");$("adminView").classList.remove("hidden");load() }
function showLogin(){ $("adminView").classList.add("hidden");$("loginView").classList.remove("hidden") }

async function init(){
 if(!URL||!KEY){$("loginMsg").textContent="Supabase URL/key not found in config.js.";return}
 sb=window.supabase.createClient(URL,KEY);
 const {data}=await sb.auth.getSession();data.session?showAdmin():showLogin();
 sb.auth.onAuthStateChange((_e,s)=>s?showAdmin():showLogin());
}

$("loginBtn").onclick=async()=>{
 $("loginMsg").textContent="Signing in…";
 const {error}=await sb.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value});
 if(error)$("loginMsg").textContent=error.message;
};
$("logoutBtn").onclick=()=>sb.auth.signOut();
$("refreshBtn").onclick=load;
$("saveBtn").onclick=save;
$("cancelBtn").onclick=()=>{editingId=null;renderForm();$("saveBtn").textContent="Add record";$("cancelBtn").classList.add("hidden")};
document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>{document.querySelectorAll(".tab").forEach(x=>x.classList.remove("active"));b.classList.add("active");table=b.dataset.table;load()});
init();
})();