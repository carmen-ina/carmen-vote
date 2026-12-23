import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./config.js";

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const tableNames = {
  voting_events: "Voting events",
  voting_tutorials: "Voting tutorials",
  schedule: "Voting schedule",
  results: "Voting results",
  updates: "Updates"
};

const fields = {
  voting_events: [
    ["title","Title","text",true],
    ["award_name","Award Name","text",true],
    ["platform","Platform","text",false],
    ["description","Description","textarea",false],
    ["image_url","Image URL","text",false],
    ["start_date","Start Date","date",false],
    ["end_date","End Date","date",false],
    ["status","Status","select",false,["upcoming","active","ended"]],
    ["voting_url","Voting URL","text",false],
    ["priority","Priority","select",false,["high","normal","low"]]
  ],
  voting_tutorials: [
    ["voting_event_id","Voting Event ID","text",true],
    ["step_number","Step Number","number",true],
    ["step_title","Step Title","text",true],
    ["instructions","Instructions","textarea",false],
    ["image_url","Image URL","text",false]
  ],
  schedule: [
    ["event_name","Event Name","text",true],
    ["platform","Platform","text",false],
    ["start_date","Start Date","date",false],
    ["end_date","End Date","date",false],
    ["status","Status","select",false,["upcoming","active","ended"]]
  ],
  results: [
    ["title","Title","text",true],
    ["description","Description","textarea",false],
    ["image_url","Image URL","text",false]
  ],
  updates: [
    ["title","Title","text",true],
    ["update_type","Update Type","text",false],
    ["content","Content","textarea",false],
    ["image_url","Image URL","text",false]
  ]
};

let currentTable = "voting_events";
let editingId = null;

const form = document.querySelector("#recordForm");
const formFields = document.querySelector("#formFields");
const recordsEl = document.querySelector("#records");
const countEl = document.querySelector("#count");
const tableTitle = document.querySelector("#tableTitle");
const saveBtn = document.querySelector("#saveBtn");
const cancelBtn = document.querySelector("#cancelBtn");
const actionMsg = document.querySelector("#actionMsg");

function esc(value = "") {
  return String(value).replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[c]));
}

function message(text="", error=false) {
  actionMsg.textContent = text;
  actionMsg.className = "message" + (text ? " show" : "") + (error ? " error" : " success");
}

function renderForm(row = {}) {
  formFields.innerHTML = fields[currentTable].map(field => {
    const [name,label,type,required,options] = field;
    const value = row[name] ?? "";
    const req = required ? "required" : "";

    if(type === "textarea") {
      return `<div class="field full">
        <label for="field-${name}">${esc(label)}</label>
        <textarea id="field-${name}" ${req}>${esc(value)}</textarea>
      </div>`;
    }

    if(type === "select") {
      return `<div class="field">
        <label for="field-${name}">${esc(label)}</label>
        <select id="field-${name}" ${req}>
          <option value="">Select...</option>
          ${options.map(o => `<option value="${esc(o)}" ${value === o ? "selected" : ""}>${esc(o)}</option>`).join("")}
        </select>
      </div>`;
    }

    return `<div class="field">
      <label for="field-${name}">${esc(label)}</label>
      <input id="field-${name}" type="${esc(type)}" value="${esc(value)}" ${req}>
    </div>`;
  }).join("");
}

async function loadRecords() {
  recordsEl.innerHTML = `<div class="loading">Loading...</div>`;

  const { data, error } = await supabase
    .from(currentTable)
    .select("*")
    .order("created_at", { ascending:false });

  if(error) {
    recordsEl.innerHTML = `<div class="empty">${esc(error.message)}</div>`;
    countEl.textContent = "0";
    return;
  }

  countEl.textContent = data.length;

  if(!data.length) {
    recordsEl.innerHTML = `<div class="empty">No records yet.</div>`;
    return;
  }

  recordsEl.innerHTML = data.map(row => {
    const main = row.title || row.event_name || row.step_title || "Record";
    const meta = row.id ? `ID: ${row.id}` : "";
    return `<article class="record">
      <div class="record-main">
        <div class="record-title">${esc(main)}</div>
        <div class="record-meta">${esc(meta)}</div>
      </div>
      <div class="record-actions">
        <button class="btn btn-secondary edit-btn" data-id="${esc(row.id)}">Edit</button>
        <button class="btn btn-danger delete-btn" data-id="${esc(row.id)}">Delete</button>
      </div>
    </article>`;
  }).join("");

  document.querySelectorAll(".edit-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const row = data.find(x => String(x.id) === String(btn.dataset.id));
      if(!row) return;
      editingId = row.id;
      renderForm(row);
      saveBtn.textContent = "Save changes";
      cancelBtn.hidden = false;
      window.scrollTo({top:0,behavior:"smooth"});
    });
  });

  document.querySelectorAll(".delete-btn").forEach(btn => {
    btn.addEventListener("click", () => deleteRecord(btn.dataset.id));
  });
}

async function saveRecord() {
  const payload = {};

  for(const field of fields[currentTable]) {
    const name = field[0];
    const input = document.querySelector(`#field-${name}`);
    if(!input) continue;
    let value = input.value.trim();
    payload[name] = value === "" ? null : value;

    if(field[2] === "number" && value !== "") {
      payload[name] = Number(value);
    }
  }

  saveBtn.disabled = true;
  message("Saving...");

  let result;
  if(editingId) {
    result = await supabase.from(currentTable).update(payload).eq("id", editingId);
  } else {
    result = await supabase.from(currentTable).insert(payload);
  }

  saveBtn.disabled = false;

  if(result.error) {
    message(result.error.message, true);
    return;
  }

  message(editingId ? "Changes saved." : "Record added.");
  editingId = null;
  saveBtn.textContent = "Add record";
  cancelBtn.hidden = true;
  renderForm();
  await loadRecords();
}

async function deleteRecord(id) {
  if(!confirm("Delete this record?")) return;

  const { error } = await supabase.from(currentTable).delete().eq("id", id);

  if(error) {
    message(error.message, true);
    return;
  }

  message("Record deleted.");
  await loadRecords();
}

document.querySelectorAll(".tab").forEach(tab => {
  tab.addEventListener("click", async () => {
    document.querySelectorAll(".tab").forEach(x => x.classList.remove("active"));
    tab.classList.add("active");

    currentTable = tab.dataset.table;
    editingId = null;
    tableTitle.textContent = tableNames[currentTable];
    saveBtn.textContent = "Add record";
    cancelBtn.hidden = true;
    message("");
    renderForm();
    await loadRecords();
  });
});

form.addEventListener("submit", async e => {
  e.preventDefault();
  await saveRecord();
});

cancelBtn.addEventListener("click", () => {
  editingId = null;
  saveBtn.textContent = "Add record";
  cancelBtn.hidden = true;
  renderForm();
  message("");
});

renderForm();
loadRecords();
