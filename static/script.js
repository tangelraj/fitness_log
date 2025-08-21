const API = "/api/workouts";
const SUMMARY = "/api/summary";

const form = document.getElementById("workoutForm");
const userEl = document.getElementById("user");
const typeEl = document.getElementById("type");
const durationEl = document.getElementById("duration");
const editingIdEl = document.getElementById("editingId");
const submitBtn = document.getElementById("submitBtn");
const cancelBtn = document.getElementById("cancelBtn");
const formMsg = document.getElementById("formMsg");

async function loadWorkouts() {
  try {
    const res = await fetch(API);
    const json = await res.json();
    const tbody = document.querySelector("#workoutTable tbody");
    tbody.innerHTML = "";
    json.workouts.forEach(w => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${w.id}</td>
        <td>${escapeHtml(w.user)}</td>
        <td>${escapeHtml(w.type)}</td>
        <td>${w.duration}</td>
        <td>
          <button class="btn btn-sm btn-info me-1" onclick="startEdit(${w.id})">Edit</button>
          <button class="btn btn-sm btn-danger" onclick="deleteWorkout(${w.id})">Delete</button>
        </td>
      `;
      tbody.appendChild(tr);
    });
  } catch (err) {
    showFormMsg("Error loading workouts", false);
  }
}

async function loadSummary() {
  try {
    const res = await fetch(SUMMARY);
    const json = await res.json();
    document.getElementById("totalDuration").textContent = json.total_duration;
    const byUserDiv = document.getElementById("byUser");
    byUserDiv.innerHTML = "";
    for (const [user, dur] of Object.entries(json.by_user)) {
      const p = document.createElement("p");
      p.innerHTML = `<strong>${escapeHtml(user)}:</strong> ${dur} min`;
      byUserDiv.appendChild(p);
    }
  } catch (err) {
    // ignore silently
  }
}

function showFormMsg(text, ok=true) {
  formMsg.textContent = text;
  formMsg.style.color = ok ? "green" : "red";
  setTimeout(() => (formMsg.textContent = ""), 3000);
}

function escapeHtml(s = "") {
  return s.toString()
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const payload = {
    user: userEl.value.trim(),
    type: typeEl.value.trim(),
    duration: durationEl.value ? parseFloat(durationEl.value) : undefined
  };

  const editingId = editingIdEl.value ? parseInt(editingIdEl.value, 10) : null;
  const url = editingId ? `${API}/${editingId}` : API;
  const method = editingId ? "PUT" : "POST";

  try {
    const res = await fetch(url, {
      method,
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify(payload)
    });
    const json = await res.json();
    if (!res.ok) {
      showFormMsg(json.error || "Request failed", false);
      return;
    }
    showFormMsg(editingId ? "Workout updated" : "Workout added", true);
    resetForm();
    loadWorkouts();
    loadSummary();
  } catch (err) {
    showFormMsg("Network error", false);
  }
});

function startEdit(id) {
  // fetch workout and fill form
  fetch(`${API}/${id}`).then(r => r.json()).then(json => {
    if (json.error) {
      showFormMsg(json.error, false);
      return;
    }
    editingIdEl.value = json.id;
    userEl.value = json.user;
    typeEl.value = json.type;
    durationEl.value = json.duration;
    submitBtn.textContent = "Update Workout";
    cancelBtn.classList.remove("d-none");
  }).catch(() => showFormMsg("Failed to load workout", false));
}

cancelBtn.addEventListener("click", resetForm);

function resetForm() {
  editingIdEl.value = "";
  form.reset();
  submitBtn.textContent = "Add Workout";
  cancelBtn.classList.add("d-none");
  formMsg.textContent = "";
}

async function deleteWorkout(id) {
  if (!confirm("Delete this workout?")) return;
  try {
    const res = await fetch(`${API}/${id}`, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok) {
      showFormMsg(json.error || "Delete failed", false);
      return;
    }
    showFormMsg("Workout deleted", true);
    loadWorkouts();
    loadSummary();
  } catch {
    showFormMsg("Network error", false);
  }
}

document.getElementById("refreshSummary").addEventListener("click", loadSummary);

// initial load
loadWorkouts();
loadSummary();
