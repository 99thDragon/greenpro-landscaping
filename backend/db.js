const fs = require("fs");
const path = require("path");

// Vercel has a read-only filesystem — use /tmp for writable storage
const DB_FILE = process.env.VERCEL
  ? "/tmp/greenpro-jobs.json"
  : path.join(__dirname, "db", "jobs.json");

function read() {
  if (!fs.existsSync(DB_FILE)) return { jobs: [], nextId: 1 };
  return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
}

function write(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

function insertJob(job) {
  const data = read();
  const newJob = {
    id: data.nextId++,
    ...job,
    status: "New",
    created_at: new Date().toISOString(),
  };
  data.jobs.push(newJob);
  write(data);
  return newJob;
}

function getJobs({ status, type } = {}) {
  const { jobs } = read();
  let filtered = jobs;
  if (status) filtered = filtered.filter(j => j.status === status);
  if (type)   filtered = filtered.filter(j => j.ai_job_type === type);
  const order = { ASAP: 1, Soon: 2, Routine: 3 };
  return filtered.sort((a, b) => {
    const diff = (order[a.ai_urgency] || 3) - (order[b.ai_urgency] || 3);
    return diff !== 0 ? diff : new Date(b.created_at) - new Date(a.created_at);
  });
}

function getJob(id) {
  return read().jobs.find(j => j.id === Number(id)) || null;
}

function updateStatus(id, status) {
  const data = read();
  const job = data.jobs.find(j => j.id === Number(id));
  if (job) { job.status = status; write(data); }
}

function getStats() {
  const { jobs } = read();
  return {
    total:      jobs.length,
    new:        jobs.filter(j => j.status === "New").length,
    inProgress: jobs.filter(j => j.status === "In Progress").length,
    completed:  jobs.filter(j => j.status === "Completed").length,
  };
}

module.exports = { insertJob, getJobs, getJob, updateStatus, getStats };
