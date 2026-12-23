import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./config.js";

const configured = SUPABASE_PUBLISHABLE_KEY !== "PASTE_YOUR_PUBLISHABLE_KEY_HERE";
const supabase = configured ? createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY) : null;

const esc = (v="") => String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const empty = (msg="No information yet") => `<div class="empty"><h3>${esc(msg)}</h3><p>Information will appear here when it is added.</p></div>`;

async function getRows(table, options={}) {
  if (!supabase) return [];
  let q = supabase.from(table).select("*");
  if (options.order) q = q.order(options.order, {ascending: options.ascending ?? true});
  if (options.eq) q = q.eq(options.eq[0], options.eq[1]);
  const {data,error} = await q;
  if(error){ console.error(error); return []; }
  return data || [];
}

function renderVoting(rows, status="all"){
  const el=document.querySelector("#voting-list"); if(!el)return;
  const filtered=status==="all"?rows:rows.filter(x=>x.status===status);
  if(!filtered.length){el.innerHTML=empty("No voting events yet");return;}
  el.innerHTML=filtered.map(x=>`<article class="card">
    <div class="meta">${esc((x.status||"upcoming").toUpperCase())} · ${esc(x.priority||"normal").toUpperCase()}</div>
    <h3>${esc(x.title)}</h3><p>${esc(x.description||"Official CARMEN voting event.")}</p>
    <p><b>${esc(x.platform||"Official platform")}</b> · ${esc(x.start_date||"")} ${x.end_date?`— ${esc(x.end_date)}`:""}</p>
    ${x.voting_url?`<a href="${esc(x.voting_url)}" target="_blank" rel="noopener">Open official voting page →</a>`:""}
  </article>`).join("");
}

async function loadVoting(){
  const rows=await getRows("voting_events",{order:"start_date"});
  renderVoting(rows);
  document.querySelectorAll(".filter").forEach(b=>b.addEventListener("click",()=>{
    document.querySelectorAll(".filter").forEach(x=>x.classList.remove("active"));b.classList.add("active");renderVoting(rows,b.dataset.status);
  }));
}

async function loadTutorials(){
  const el=document.querySelector("#tutorial-list");if(!el)return;
  const rows=await getRows("voting_tutorials",{order:"step_number"});
  if(!rows.length){el.innerHTML=empty("No voting guides yet");return;}
  el.innerHTML=rows.map(x=>`<article class="card"><div class="meta">STEP ${esc(x.step_number)}</div><h3>${esc(x.step_title||"Voting step")}</h3><p>${esc(x.instructions||"")}</p>${x.image_url?`<img src="${esc(x.image_url)}" alt="" style="max-width:100%;border-radius:16px">`:""}</article>`).join("");
}

async function loadSchedule(){
  const el=document.querySelector("#schedule-list");if(!el)return;
  const rows=await getRows("schedule",{order:"start_date"});
  if(!rows.length){el.innerHTML=empty("No voting dates yet");return;}
  el.innerHTML=rows.map(x=>`<article class="card"><div class="meta">${esc((x.status||"upcoming").toUpperCase())}</div><h3>${esc(x.event_name)}</h3><p>${esc(x.platform||"")}</p><p><b>${esc(x.start_date||"")}</b>${x.end_date?` — ${esc(x.end_date)}`:""}</p></article>`).join("");
}

async function loadResults(){
  const el=document.querySelector("#results-list");if(!el)return;
  const rows=await getRows("results",{order:"created_at",ascending:false});
  if(!rows.length){el.innerHTML=empty("The archive starts here");return;}
  el.innerHTML=rows.map(x=>`<article class="card"><div class="meta">CARMEN ARCHIVE</div><h3>${esc(x.title||"Voting achievement")}</h3><p>${esc(x.description||"")}</p></article>`).join("");
}

async function loadUpdates(){
  const el=document.querySelector("#updates-list");if(!el)return;
  const rows=await getRows("updates",{order:"created_at",ascending:false});
  if(!rows.length){el.innerHTML=empty("No updates yet");return;}
  el.innerHTML=rows.map(x=>`<article class="card"><div class="meta">${esc(x.update_type||"UPDATE")}</div><h3>${esc(x.title||"Voting update")}</h3><p>${esc(x.content||x.description||"")}</p></article>`).join("");
}

async function loadHome(){
  const el=document.querySelector("#priority");if(!el)return;
  const rows=await getRows("voting_events",{order:"start_date"});
  const active=rows.find(x=>x.status==="active");
  if(active){el.innerHTML=`<b>${esc(active.title)}</b><br><span>${esc(active.description||"Active voting event.")}</span>`;}
  else el.innerHTML=`<b>No active voting right now</b><br><span>Check the Voting section for upcoming CARMEN events.</span>`;
}

if(!configured){
  document.querySelectorAll("#voting-list,#tutorial-list,#schedule-list,#results-list,#updates-list").forEach(el=>el.innerHTML=empty("Supabase key not configured yet"));
}
loadHome();loadVoting();loadTutorials();loadSchedule();loadResults();loadUpdates();
