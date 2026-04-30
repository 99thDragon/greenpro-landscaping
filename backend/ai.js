const fs = require("fs");
const path = require("path");

// Demo mode responses — realistic outputs keyed by service type.
// Used when no API key is set. Swaps out automatically once key is added.
const DEMO_RESPONSES = {
  "Lawn Mowing": {
    jobType: "Lawn Mowing", complexity: "Medium", urgency: "Soon",
    equipment: ["Standard mower", "Edger", "Leaf blower"],
    summary: "Overgrown lawn needs a full mow and clean edge along all borders. Clippings to be bagged.",
    estimatedHours: "2-3 hours", notes: "Check gate access before arrival.",
  },
  "Tree Trimming": {
    jobType: "Tree Trimming", complexity: "Large", urgency: "ASAP",
    equipment: ["Chainsaw", "Pole pruner", "Safety harness", "Chipper"],
    summary: "Large tree branches overhanging structure — safety trim required. Debris removal included.",
    estimatedHours: "3-5 hours", notes: "Two-person crew recommended. Aerial lift may be needed.",
  },
  "Garden Design": {
    jobType: "Garden Design", complexity: "Small", urgency: "Routine",
    equipment: ["Trowel", "Garden fork", "Mulch spreader"],
    summary: "Front flower bed refresh — new plants, soil amendment, and fresh mulch layer.",
    estimatedHours: "2-4 hours", notes: "Customer prefers low-maintenance native plants.",
  },
  "Debris Cleanup": {
    jobType: "Debris Cleanup", complexity: "Medium", urgency: "Soon",
    equipment: ["Rake", "Leaf blower", "Dump bags", "Pickup truck"],
    summary: "Heavy leaf and branch debris covering yard after storm. Full cleanup and haul-away needed.",
    estimatedHours: "2-3 hours", notes: "Check local dump fees for yard waste.",
  },
  "Edging": {
    jobType: "Edging", complexity: "Small", urgency: "Routine",
    equipment: ["Edger", "String trimmer", "Leaf blower"],
    summary: "Driveway and walkway edges overgrown. Clean cut needed along all hard surfaces.",
    estimatedHours: "1-2 hours", notes: "Can be combined with mow visit.",
  },
  "Irrigation": {
    jobType: "Irrigation", complexity: "Medium", urgency: "Soon",
    equipment: ["Pipe cutter", "Fittings kit", "Pressure gauge", "Shovel"],
    summary: "Irrigation system inspection and repair — one broken sprinkler head and clogged zone reported.",
    estimatedHours: "1-2 hours", notes: "Turn off main water before arrival.",
  },
  "Mulching": {
    jobType: "Mulching", complexity: "Small", urgency: "Routine",
    equipment: ["Wheelbarrow", "Mulch spreader", "Garden gloves"],
    summary: "Apply fresh 2-inch mulch layer across all garden beds. Approximately 4 cubic yards needed.",
    estimatedHours: "2-3 hours", notes: "Customer to confirm mulch color preference.",
  },
  "General Maintenance": {
    jobType: "General Maintenance", complexity: "Medium", urgency: "Routine",
    equipment: ["Standard mower", "Edger", "Trimmer", "Leaf blower"],
    summary: "General yard maintenance visit — mow, edge, trim, and blow all surfaces clean.",
    estimatedHours: "2-4 hours", notes: "Recurring visit — note any changes since last time.",
  },
};

async function analyzeJob(photoPath, description, serviceType, propertySize) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  const isDemoMode = !apiKey || apiKey === "your_api_key_here" || !photoPath;

  if (isDemoMode) {
    console.log("  [AI] Running in DEMO MODE — add API key to .env for real vision analysis.");
    const base = DEMO_RESPONSES[serviceType] || DEMO_RESPONSES["General Maintenance"];
    const sizeMap = { "Small (under 500 sqft)": "Small", "Medium (500–1000 sqft)": "Medium", "Large (1000–2500 sqft)": "Large", "Extra Large (2500+ sqft)": "Large" };
    return {
      success: true,
      data: {
        ...base,
        complexity: sizeMap[propertySize] || base.complexity,
        summary: description
          ? `${description.charAt(0).toUpperCase() + description.slice(1)} — ${base.summary}`
          : base.summary,
      },
    };
  }

  // ── Real Claude Vision analysis ───────────────────────────
  const Anthropic = require("@anthropic-ai/sdk");
  const client = new Anthropic({ apiKey });

  try {
    const imageBuffer = fs.readFileSync(photoPath);
    const base64Image = imageBuffer.toString("base64");
    const ext = path.extname(photoPath).toLowerCase();
    const mediaType = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";

    const response = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 1024,
      system: `You are an AI assistant for GreenPro Landscaping. Analyze the customer's photo and job details,
then return ONLY a valid JSON object — no markdown, no explanation.`,
      messages: [{
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: mediaType, data: base64Image } },
          { type: "text", text: `Analyze this landscaping job and return JSON with these fields:
{
  "jobType": "one of: Lawn Mowing | Tree Trimming | Garden Design | Debris Cleanup | Edging | Irrigation | Mulching | General Maintenance",
  "complexity": "one of: Small | Medium | Large",
  "urgency": "one of: Routine | Soon | ASAP",
  "equipment": ["tools needed"],
  "summary": "1-2 sentence summary for Steve of what needs to be done",
  "estimatedHours": "e.g. 2-3 hours",
  "notes": "anything Steve should know before arriving"
}

Service: ${serviceType} | Size: ${propertySize}
Description: ${description || "None provided"}` },
        ],
      }],
    });

    return { success: true, data: JSON.parse(response.content[0].text.trim()) };
  } catch (err) {
    console.error("  [AI] Analysis error:", err.message);
    return { success: false, data: DEMO_RESPONSES[serviceType] || DEMO_RESPONSES["General Maintenance"] };
  }
}

module.exports = { analyzeJob };
