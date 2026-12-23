import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
} from "./config.js";

const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);

const loginView = document.querySelector("#loginView");
const adminView = document.querySelector("#adminView");
const emailInput = document.querySelector("#email");
const passwordInput = document.querySelector("#password");
const loginBtn = document.querySelector("#loginBtn");
const logoutBtn = document.querySelector("#logoutBtn");
const loginMsg = document.querySelector("#loginMsg");
const actionMsg = document.querySelector("#actionMsg");
const formArea = document.querySelector("#formArea");
const recordsEl = document.querySelector("#records");
const countEl = document.querySelector("#count");
const tableTitle = document.querySelector("#tableTitle");
const tableLabel = document.querySelector("#tableLabel");
const saveBtn = document.querySelector("#saveBtn");
const cancelBtn = document.querySelector("#cancelBtn");
const refreshBtn = document.querySelector("#refreshBtn");

let currentTable = "voting_events";
let editingId = null;

const fields = {
  voting_events: [
    ["title", "Title", "text", true],
    ["award_name", "Award Name", "text"],
    ["platform", "Platform", "text"],
    ["description", "Description", "textarea"],
    ["image_url", "Image URL", "text"],
    ["start_date", "Start Date", "date"],
    ["end_date", "End Date", "date"],
    ["status", "Status", "select", ["upcoming", "active", "ended"]],
    ["voting_url", "Voting URL", "text"],
    ["priority", "Priority", "select", ["high", "normal", "low"]]
  ],

  voting_tutorials: [
    ["voting_event_id", "Voting Event ID", "text"],
    ["step_number", "Step Number", "number"],
    ["step_title", "Step Title", "text"],
    ["instructions", "Instructions", "textarea"],
    ["image_url", "Image URL", "text"]
  ],

  schedule: [
    ["event_name", "Event Name", "text", true],
    ["platform", "Platform", "text"],
    ["start_date", "Start Date", "date"],
    ["end_date", "End Date", "date"],
    ["status", "Status", "select", ["upcoming", "active", "ended"]]
  ],

  results: [
    ["title", "Title", "text", true],
    ["description", "Description", "textarea"],
    ["image_url", "Image URL", "text"]
  ],

  updates: [
    ["title", "Title", "text", true],
    ["update_type", "Update Type", "text"],
    ["content", "Content", "textarea"],
    ["image_url", "Image URL", "text"]
  ]
};

function esc(value = "") {
  return String(value).replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

function showMessage(element, message, error = false) {
  element.textContent = message;
  element.style.color = error ? "#b42318" : "";
}

function renderForm(row = {}) {
  formArea.innerHTML = fields[currentTable].map(field => {
    const [name, label, type, requiredOrOptions] = field;

    let required = requiredOrOptions === true ? "required" : "";
    let value = row[name] ?? "";

    if (type === "textarea") {
      return `
        <label>
          ${esc(label)}
          <textarea id="field-${name}" ${required}>${esc(value)}</textarea>
        </label>
      `;
    }

    if (type === "select") {
      const options = requiredOrOptions || [];
      return `
        <label>
          ${esc(label)}
          <select id="field-${name}" ${required}>
            <option value="">Select...</option>
            ${options.map(option => `
              <option value="${esc(option)}" ${value === option ? "selected" : ""}>
                ${esc(option)}
              </option>
            `).join("")}
          </select>
        </label>
      `;
    }

    return `
      <label>
        ${esc(label)}
        <input
          id="field-${name}"
          type="${esc(type)}"
          value="${esc(value)}"
          ${required}
        >
      </label>
    `;
  }).join("");
}

async function checkAdmin() {
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    loginView.classList.remove("hidden");
    adminView.classList.add("hidden");
    return false;
  }

  const { data, error } = await supabase
    .from("admins")
    .select("id,is_active")
    .eq("user_id", user.id)
    .eq("is_active", true)
    .maybeSingle();

  console.log("USER:", user);
  console.log("ADMIN DATA:", data);
  console.log("ADMIN ERROR:", error);

  if (error || !data) {
    await supabase.auth.signOut();
    loginView.classList.remove("hidden");
    adminView.classList.add("hidden");
    showMessage(loginMsg, "Account ini bukan admin.", true);
    return false;
  }

  loginView.classList.add("hidden");
  adminView.classList.remove("hidden");
  return true;
}

async function login() {
  const email = emailInput.value.trim();
  const password = passwordInput.value;

  if (!email || !password) {
    showMessage(loginMsg, "Masukkan email dan password.", true);
    return;
  }

  loginBtn.disabled = true;
  showMessage(loginMsg, "Signing in...");

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password
  });

  loginBtn.disabled = false;

  if (error) {
    showMessage(loginMsg, error.message, true);
    return;
  }

  showMessage(loginMsg, "");
  await checkAdmin();
  await loadRecords();
}

async function logout() {
  await supabase.auth.signOut();
  location.reload();
}

function updateTitle() {
  const titles = {
    voting_events: ["VOTING", "Voting events"],
    voting_tutorials: ["TUTORIALS", "Voting tutorials"],
    schedule: ["SCHEDULE", "Voting schedule"],
    results: ["RESULTS", "Voting results"],
    updates: ["UPDATES", "Updates"]
  };

  tableLabel.textContent = titles[currentTable][0];
  tableTitle.textContent = titles[currentTable][1];
}

async function loadRecords() {
  updateTitle();

  recordsEl.innerHTML = "<p>Loading...</p>";

  const { data, error } = await supabase
    .from(currentTable)
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    recordsEl.innerHTML = `<p>${esc(error.message)}</p>`;
    countEl.textContent = "";
    return;
  }

  countEl.textContent = `${data.length} record(s)`;

  if (!data.length) {
    recordsEl.innerHTML = "<p>No records yet.</p>";
    renderForm();
    return;
  }

  recordsEl.innerHTML = data.map(row => {
    const mainField =
      row.title ||
      row.event_name ||
      row.step_title ||
      "Record";

    return `
      <article class="record">
        <div>
          <strong>${esc(mainField)}</strong>
          <small>ID: ${esc(row.id)}</small>
        </div>

        <div class="record-actions">
          <button
            class="secondary edit-btn"
            data-id="${esc(row.id)}">
            Edit
          </button>

          <button
            class="secondary delete-btn"
            data-id="${esc(row.id)}">
            Delete
          </button>
        </div>
      </article>
    `;
  }).join("");

  document.querySelectorAll(".edit-btn").forEach(button => {
    button.addEventListener("click", () => {
      const row = data.find(x => x.id === button.dataset.id);

      if (!row) return;

      editingId = row.id;
      renderForm(row);

      saveBtn.textContent = "Save changes";
      cancelBtn.classList.remove("hidden");

      window.scrollTo({
        top: 0,
        behavior: "smooth"
      });
    });
  });

  document.querySelectorAll(".delete-btn").forEach(button => {
    button.addEventListener("click", () => deleteRecord(button.dataset.id));
  });

  renderForm();
}

async function saveRecord() {
  const payload = {};

  for (const field of fields[currentTable]) {
    const name = field[0];
    const input = document.querySelector(`#field-${name}`);

    if (!input) continue;

    let value = input.value.trim();

    payload[name] = value === "" ? null : value;

    if (field[2] === "number" && value !== "") {
      payload[name] = Number(value);
    }
  }

  saveBtn.disabled = true;
  showMessage(actionMsg, "Saving...");

  let result;

  if (editingId) {
    result = await supabase
      .from(currentTable)
      .update(payload)
      .eq("id", editingId);
  } else {
    result = await supabase
      .from(currentTable)
      .insert(payload);
  }

  saveBtn.disabled = false;

  if (result.error) {
    showMessage(actionMsg, result.error.message, true);
    return;
  }

  showMessage(
    actionMsg,
    editingId ? "Changes saved." : "Record added."
  );

  editingId = null;
  saveBtn.textContent = "Add record";
  cancelBtn.classList.add("hidden");

  renderForm();
  await loadRecords();
}

async function deleteRecord(id) {
  if (!confirm("Delete this record?")) return;

  const { error } = await supabase
    .from(currentTable)
    .delete()
    .eq("id", id);

  if (error) {
    showMessage(actionMsg, error.message, true);
    return;
  }

  showMessage(actionMsg, "Record deleted.");
  await loadRecords();
}

function cancelEdit() {
  editingId = null;
  saveBtn.textContent = "Add record";
  cancelBtn.classList.add("hidden");
  renderForm();
  showMessage(actionMsg, "");
}

document.querySelectorAll(".tab").forEach(button => {
  button.addEventListener("click", async () => {
    document.querySelectorAll(".tab")
      .forEach(x => x.classList.remove("active"));

    button.classList.add("active");

    currentTable = button.dataset.table;

    editingId = null;
    saveBtn.textContent = "Add record";
    cancelBtn.classList.add("hidden");

    await loadRecords();
  });
});

loginBtn.addEventListener("click", login);
logoutBtn.addEventListener("click", logout);
saveBtn.addEventListener("click", saveRecord);
cancelBtn.addEventListener("click", cancelEdit);
refreshBtn.addEventListener("click", loadRecords);

passwordInput.addEventListener("keydown", event => {
  if (event.key === "Enter") login();
});

await checkAdmin();

if (!adminView.classList.contains("hidden")) {
  await loadRecords();
}
