// utils/aiModeDetector.js
function detectMode(query) {
  const lower = query.toLowerCase();

  if (
    lower.includes("patient") ||
    lower.includes("diagnosis") ||
    lower.includes("lab") ||
    lower.includes("drug") ||
    lower.includes("test") ||
    lower.includes("treatment")
  ) {
    return "medical";
  }

  if (
    lower.includes("component") ||
    lower.includes("api") ||
    lower.includes("code") ||
    lower.includes("bug") ||
    lower.includes("model") ||
    lower.includes("route") ||
    lower.includes("backend")
  ) {
    return "technical";
  }

  if (
    lower.includes("schedule") ||
    lower.includes("appointment") ||
    lower.includes("billing") ||
    lower.includes("invoice") ||
    lower.includes("staff")
  ) {
    return "administrative";
  }

  return "general";
}

module.exports = { detectMode };
