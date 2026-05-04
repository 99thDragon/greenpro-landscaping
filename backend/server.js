require("dotenv").config();
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { insertJob, getJobs, getJob, updateStatus, getStats } = require("./db");
const { analyzeJob } = require("./ai");

const app = express();
const PORT = process.env.PORT || 3000;

// Vercel has a read-only filesystem — uploads go to /tmp
const UPLOAD_DIR = process.env.VERCEL
  ? "/tmp/greenpro-uploads"
  : path.join(__dirname, "uploads");

// Ensure upload directory exists (important on Vercel /tmp)
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

app.use(cors());
app.use(express.json());
app.use("/uploads", express.static(UPLOAD_DIR));
app.use(express.static(path.join(__dirname, "../frontend")));

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const unique = Date.now() + "-" + Math.round(Math.random() * 1e6);
    cb(null, unique + path.extname(file.originalname));
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ok = /jpeg|jpg|png|heic|webp/.test(path.extname(file.originalname).toLowerCase());
    cb(ok ? null : new Error("Only image files allowed"), ok);
  },
});

// ── Submit a new job ──────────────────────────────────────────
app.post("/api/jobs", upload.single("photo"), async (req, res) => {
  const { customer_name, phone, email, service_type, property_size, description } = req.body;

  if (!customer_name || !phone || !email || !service_type || !property_size) {
    return res.status(400).json({ error: "All fields are required." });
  }

  const photoPath = req.file ? req.file.path : null;
  const photoUrl  = req.file ? `/uploads/${req.file.filename}` : null;

  let ai = { jobType: service_type, complexity: "Medium", urgency: "Routine", equipment: [], summary: description || "", estimatedHours: "TBD", notes: "" };
  const result = await analyzeJob(photoPath, description, service_type, property_size);
  if (result.success) ai = result.data;

  const job = insertJob({
    customer_name, phone, email, service_type, property_size, description,
    photo_path:    photoUrl,
    ai_job_type:   ai.jobType,
    ai_complexity: ai.complexity,
    ai_urgency:    ai.urgency,
    ai_equipment:  JSON.stringify(ai.equipment),
    ai_summary:    [ai.summary, ai.estimatedHours !== "TBD" && `Est. ${ai.estimatedHours}`, ai.notes].filter(Boolean).join(" · "),
  });

  res.json({ success: true, jobId: job.id, ai });
});

// ── Get all jobs ──────────────────────────────────────────────
app.get("/api/jobs", (req, res) => {
  res.json(getJobs({ status: req.query.status, type: req.query.type }));
});

// ── Get single job ────────────────────────────────────────────
app.get("/api/jobs/:id", (req, res) => {
  const job = getJob(req.params.id);
  if (!job) return res.status(404).json({ error: "Job not found" });
  res.json(job);
});

// ── Update status ─────────────────────────────────────────────
app.patch("/api/jobs/:id/status", (req, res) => {
  const { status } = req.body;
  if (!["New", "In Progress", "Completed"].includes(status))
    return res.status(400).json({ error: "Invalid status" });
  updateStatus(req.params.id, status);
  res.json({ success: true });
});

// ── Stats ─────────────────────────────────────────────────────
app.get("/api/stats", (req, res) => res.json(getStats()));

// Only start the server locally — Vercel handles this in production
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`\n🌿 GreenPro server running at http://localhost:${PORT}`);
    console.log(`   Customer page:   http://localhost:${PORT}/index.html`);
    console.log(`   Admin dashboard: http://localhost:${PORT}/dashboard.html\n`);
  });
}

module.exports = app;
