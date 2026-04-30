const grid = document.getElementById("jobs-grid");
const modal = document.getElementById("modal");
const modalTitle = document.getElementById("modal-title");
const modalBody = document.getElementById("modal-body");
const pageTitle = document.getElementById("page-title");
const pageSubtitle = document.getElementById("page-subtitle");

let currentStatusFilter = "all";
let currentTypeFilter = "all";
let allJobs = [];

const urgencyOrder = { ASAP: 1, Soon: 2, Routine: 3 };
const jobEmoji = {
  "Lawn Mowing": "🌿", "Tree Trimming": "🌳", "Garden Design": "🌸",
  "Debris Cleanup": "🍂", "Edging": "✂️", "Irrigation": "💧",
  "Mulching": "🪵", "General Maintenance": "🔧"
};

// ── Fetch & render ────────────────────────────────────────────
async function loadStats() {
  const res = await fetch("/api/stats");
  const s = await res.json();
  document.getElementById("stat-total").textContent = s.total;
  document.getElementById("stat-new").textContent = s.new;
  document.getElementById("stat-progress").textContent = s.inProgress;
  document.getElementById("stat-done").textContent = s.completed;
  pageSubtitle.textContent = `${s.new} new job${s.new !== 1 ? "s" : ""} need${s.new === 1 ? "s" : ""} your review · Sorted by urgency`;
}

async function loadJobs() {
  const params = new URLSearchParams();
  if (currentStatusFilter !== "all") params.set("status", currentStatusFilter);
  if (currentTypeFilter !== "all") params.set("type", currentTypeFilter);

  const res = await fetch("/api/jobs?" + params);
  allJobs = await res.json();
  renderJobs(allJobs);
}

function renderJobs(jobs) {
  if (!jobs.length) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1">
      <div class="icon">📭</div>
      <p>No jobs found for this filter.</p>
    </div>`;
    return;
  }

  grid.innerHTML = jobs.map(job => {
    const urgTag = urgTag => {
      const map = { ASAP: "tag-red", Soon: "tag-orange", Routine: "tag-blue" };
      return `<span class="tag ${map[urgTag] || "tag-gray"}">${urgTag}</span>`;
    };
    const cxTag = cx => {
      const map = { Small: "tag-green", Medium: "tag-orange", Large: "tag-red" };
      return `<span class="tag ${map[cx] || "tag-gray"}">${cx} job</span>`;
    };
    const statusClass = job.status.replace(" ", "-");
    const emoji = jobEmoji[job.ai_job_type] || "🔧";
    const timeAgo = formatTimeAgo(job.created_at);
    const photoHtml = job.photo_path
      ? `<img src="${job.photo_path}" alt="Job photo" style="width:100%;height:100%;object-fit:cover;" />`
      : `<div class="job-card-photo-placeholder" style="background:#E8F0EB">${emoji}</div>`;

    return `
    <div class="job-card" data-id="${job.id}">
      <div class="job-card-photo">
        ${photoHtml}
        <div class="job-card-badges">
          <span class="status-badge status-${statusClass}">${job.status}</span>
          <span class="ai-badge">AI ✓</span>
        </div>
      </div>
      <div class="job-card-body">
        <div class="job-card-header">
          <span class="job-card-name">${job.customer_name}</span>
          <span class="job-card-time">${timeAgo}</span>
        </div>
        <div class="job-card-desc">${job.description || "No description provided."}</div>
        ${job.ai_summary ? `<div class="ai-summary">${job.ai_summary}</div>` : ""}
        <div class="job-tags">
          <span class="tag tag-green">${job.ai_job_type || job.service_type}</span>
          ${cxTag(job.ai_complexity)}
          ${urgTag(job.ai_urgency)}
        </div>
        <div class="job-divider"></div>
        <div class="job-actions">
          <button class="btn btn-primary btn-sm" onclick="openModal(${job.id})">View Details</button>
          <button class="btn btn-outline btn-sm" onclick="cycleStatus(event, ${job.id}, '${job.status}')">Update Status ▾</button>
        </div>
      </div>
    </div>`;
  }).join("");
}

// ── Status cycling ────────────────────────────────────────────
async function cycleStatus(e, id, current) {
  e.stopPropagation();
  const next = { New: "In Progress", "In Progress": "Completed", Completed: "New" };
  const newStatus = next[current];
  await fetch(`/api/jobs/${id}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: newStatus }),
  });
  await loadStats();
  await loadJobs();
}

// ── Modal ─────────────────────────────────────────────────────
async function openModal(id) {
  const job = allJobs.find(j => j.id === id);
  if (!job) return;

  modalTitle.textContent = `${job.customer_name} — ${job.ai_job_type || job.service_type}`;
  const equipment = (() => { try { return JSON.parse(job.ai_equipment || "[]").join(", ") || "Standard tools"; } catch { return "Standard tools"; } })();
  const emoji = jobEmoji[job.ai_job_type] || "🔧";

  modalBody.innerHTML = `
    ${job.photo_path
      ? `<img class="modal-photo" src="${job.photo_path}" alt="Job photo" />`
      : `<div class="modal-photo-placeholder">${emoji}</div>`}

    <div class="modal-ai-box">
      <h3>✨ AI Analysis</h3>
      <div class="modal-ai-detail"><span>Job Type</span><span>${job.ai_job_type || "—"}</span></div>
      <div class="modal-ai-detail"><span>Complexity</span><span>${job.ai_complexity || "—"}</span></div>
      <div class="modal-ai-detail"><span>Urgency</span><span>${job.ai_urgency || "—"}</span></div>
      <div class="modal-ai-detail"><span>Equipment</span><span>${equipment}</span></div>
      ${job.ai_summary ? `<div style="margin-top:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,.1);font-size:12px;color:var(--accent);">${job.ai_summary}</div>` : ""}
    </div>

    <div class="modal-field"><strong>Customer</strong><span>${job.customer_name}</span></div>
    <div class="modal-field"><strong>Phone</strong><span>${job.phone}</span></div>
    <div class="modal-field"><strong>Email</strong><span>${job.email}</span></div>
    <div class="modal-field"><strong>Service Requested</strong><span>${job.service_type}</span></div>
    <div class="modal-field"><strong>Property Size</strong><span>${job.property_size}</span></div>
    ${job.description ? `<div class="modal-field"><strong>Description</strong><span>${job.description}</span></div>` : ""}
    <div class="modal-field"><strong>Current Status</strong>
      <span class="status-badge status-${job.status.replace(" ", "-")}" style="margin-top:4px;display:inline-flex">${job.status}</span>
    </div>

    <div class="modal-status-row">
      <button class="btn btn-outline btn-sm" onclick="updateStatus(${job.id},'New')">Mark New</button>
      <button class="btn btn-primary btn-sm" onclick="updateStatus(${job.id},'In Progress')">In Progress</button>
      <button class="btn btn-sm" style="background:var(--light);color:var(--dark);font-weight:600" onclick="updateStatus(${job.id},'Completed')">✅ Completed</button>
    </div>`;

  modal.classList.add("open");
}

async function updateStatus(id, status) {
  await fetch(`/api/jobs/${id}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  modal.classList.remove("open");
  await loadStats();
  await loadJobs();
}

document.getElementById("modal-close").addEventListener("click", () => modal.classList.remove("open"));
modal.addEventListener("click", (e) => { if (e.target === modal) modal.classList.remove("open"); });

// ── Sidebar nav ───────────────────────────────────────────────
document.querySelectorAll(".nav-item").forEach(item => {
  item.addEventListener("click", () => {
    document.querySelectorAll(".nav-item").forEach(i => i.classList.remove("active"));
    item.classList.add("active");
    const f = item.dataset.filter;
    currentStatusFilter = f === "all" ? "all" : f;
    const titles = { all: "Job Dashboard", New: "New Jobs", "In Progress": "In Progress", Completed: "Completed Jobs" };
    pageTitle.textContent = titles[f] || "Job Dashboard";
    loadJobs();
  });
});

// ── Type filters ──────────────────────────────────────────────
document.querySelectorAll(".filter-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    currentTypeFilter = btn.dataset.type;
    loadJobs();
  });
});

// ── Helpers ───────────────────────────────────────────────────
function formatTimeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

// ── Auto-refresh every 30s ────────────────────────────────────
async function init() {
  await loadStats();
  await loadJobs();
}

init();
setInterval(init, 30000);
