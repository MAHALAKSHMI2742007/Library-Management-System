/* tools.js - helpers for the extra features: CSV reading, barcode pattern, recommendations */
(function (root) {
  "use strict";

  /* CSV text -> array of rows. Handles "quoted, values" and doubled quotes. */
  function parseCSV(text) {
    const rows = [];
    let row = [], cell = "", quoted = false;
    text = text.replace(/^\uFEFF/, "");
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (quoted) {
        if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (ch === '"') quoted = false;
        else cell += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ",") { row.push(cell); cell = ""; }
      else if (ch === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
      else if (ch !== "\r") cell += ch;
    }
    if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(r => r.some(c => c.trim() !== ""));
  }

  /* Code 39 barcode: each character is 9 elements (bar, space, bar...), n = narrow, w = wide */
  const CODE39 = {
    "0": "nnnwwnwnn", "1": "wnnwnnnnw", "2": "nnwwnnnnw", "3": "wnwwnnnnn", "4": "nnnwwnnnw",
    "5": "wnnwwnnnn", "6": "nnwwwnnnn", "7": "nnnwnnwnw", "8": "wnnwnnwnn", "9": "nnwwnnwnn",
    "L": "nnwnnnnww", "I": "nnwnnwwnn", "B": "nnwnnwnnw", "-": "nwnnnnwnw", "*": "nwnnwnwnn"
  };
  // Returns [{ x, width }] for the black bars; "*" marks the start and end
  function barcode(text, narrow = 2) {
    const bars = [];
    let x = 0;
    for (const ch of `*${text}*`) {
      const pattern = CODE39[ch];
      if (!pattern) throw new Error("Cannot make a barcode for: " + ch);
      [...pattern].forEach((size, i) => {
        const width = size === "w" ? narrow * 3 : narrow;
        if (i % 2 === 0) bars.push({ x, width });
        x += width;
      });
      x += narrow; // gap between characters
    }
    return { bars, width: x - narrow };
  }

  const DEPT_CATEGORIES = {
    CSE: ["Computer Science"], IT: ["Computer Science"], BCA: ["Computer Science"],
    ECE: ["Science", "Mathematics"], MECH: ["Science", "Mathematics"],
    MBA: ["Management"], MATHS: ["Mathematics"], PHYSICS: ["Science"]
  };

  /* Books of the member's department subjects, most borrowed by that department first.
     Books the member already borrowed, or with no free copy, are left out. */
  function recommend(db, member, limit = 5) {
    const categories = DEPT_CATEGORIES[member.dept.toUpperCase()] || ["Fiction"];
    const dept = new Map(db.members.map(m => [m.id, m.dept.toUpperCase()]));
    const mine = new Set(), byDept = {}, all = {}, out = {};
    db.loans.forEach(l => {
      if (l.memberId === member.id) mine.add(l.bookId);
      if (!l.returnedAt) out[l.bookId] = (out[l.bookId] || 0) + 1;
      all[l.bookId] = (all[l.bookId] || 0) + 1;
      if (dept.get(l.memberId) === member.dept.toUpperCase()) byDept[l.bookId] = (byDept[l.bookId] || 0) + 1;
    });
    return db.books
      .filter(b => categories.includes(b.category) && !mine.has(b.id) && b.copiesTotal > (out[b.id] || 0))
      .sort((a, b) => (byDept[b.id] || 0) - (byDept[a.id] || 0) || (all[b.id] || 0) - (all[a.id] || 0))
      .slice(0, limit);
  }

  const Tools = { parseCSV, barcode, recommend };
  if (typeof module !== "undefined") module.exports = Tools;
  else root.Tools = Tools;
})(this);
