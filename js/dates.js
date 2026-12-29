/* dates.js - timezone-safe date maths. Dates are "YYYY-MM-DD" strings. */
(function (root) {
  "use strict";

  const DAY = 86400000;

  /* ---------- Date helpers (dates are "YYYY-MM-DD" strings) ---------- */

  // Today's date on the user's own calendar (not the UTC date).
  function todayISO(now = new Date()) {
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${now.getFullYear()}-${m}-${d}`;
  }
  // Anchoring at 12:00 UTC means time zones can never shift the date.
  const toTime = iso => Date.parse(iso + "T12:00:00Z");
  const addDays = (iso, n) => new Date(toTime(iso) + n * DAY).toISOString().slice(0, 10);
  const diffDays = (a, b) => Math.round((toTime(b) - toTime(a)) / DAY);
  const formatDate = iso => iso
    ? new Date(toTime(iso)).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" })
    : "-";

  const Dates = { todayISO, addDays, diffDays, formatDate };

  if (typeof module !== "undefined") module.exports = Dates;
  else root.Dates = Dates;
})(this);
