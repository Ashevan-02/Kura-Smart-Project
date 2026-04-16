// Shared utility helpers

/**
 * Send a standardized success response.
 */
function ok(res, data, status = 200) {
  return res.status(status).json({ data });
}

/**
 * Send a standardized error response.
 */
function fail(res, message, status = 400) {
  return res.status(status).json({ error: message });
}

/**
 * Format a Date or ISO string to YYYY-MM-DD.
 */
function toDateString(date) {
  return new Date(date).toISOString().slice(0, 10);
}

/**
 * Strip undefined/null keys from an object (useful before DB inserts).
 */
function compact(obj) {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v != null));
}

/**
 * Sleep for ms milliseconds (used in retry logic).
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

module.exports = { ok, fail, toDateString, compact, sleep };
