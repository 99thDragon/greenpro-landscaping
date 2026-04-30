const form = document.getElementById("job-form");
const photoInput = document.getElementById("photo-input");
const preview = document.getElementById("photo-preview");
const dropZone = document.getElementById("drop-zone");
const loading = document.getElementById("loading");
const successBanner = document.getElementById("success-banner");
const submitBtn = document.getElementById("submit-btn");

// Photo preview
photoInput.addEventListener("change", () => showPreview(photoInput.files[0]));

dropZone.addEventListener("dragover", (e) => { e.preventDefault(); dropZone.classList.add("dragover"); });
dropZone.addEventListener("dragleave", () => dropZone.classList.remove("dragover"));
dropZone.addEventListener("drop", (e) => {
  e.preventDefault();
  dropZone.classList.remove("dragover");
  const file = e.dataTransfer.files[0];
  if (file) { photoInput.files = e.dataTransfer.files; showPreview(file); }
});

function showPreview(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    preview.src = e.target.result;
    preview.style.display = "block";
  };
  reader.readAsDataURL(file);
}

// Form submit
form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const data = new FormData(form);
  const photo = photoInput.files[0];
  if (photo) data.set("photo", photo);

  loading.classList.add("show");
  submitBtn.disabled = true;

  try {
    const res = await fetch("/api/jobs", { method: "POST", body: data });
    const json = await res.json();

    loading.classList.remove("show");

    if (json.success) {
      form.reset();
      preview.style.display = "none";
      successBanner.style.display = "block";
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      alert("Something went wrong: " + (json.error || "Unknown error"));
    }
  } catch (err) {
    loading.classList.remove("show");
    alert("Could not connect to the server. Make sure it is running.");
  } finally {
    submitBtn.disabled = false;
  }
});
