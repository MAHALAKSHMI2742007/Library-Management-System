/* extras.js - member card, reservation queue, spine labels, CSV import, recommendations */
(function () {
  "use strict";
  const { $, esc, toast, dialog } = UI;
  const CSV_COLUMNS = ["isbn", "title", "author", "category", "publisher", "year", "shelf", "copiesTotal"];

  window.Extras = function ({ view, state, screens, actions, commit, render }) {
    const db = () => Store.db;

    /* ---------- Member card with Canvas barcode ---------- */

    screens.card = function (id) {
      const m = Logic.findMember(db(), id);
      if (!m) { view.innerHTML = `<p>Member not found. <a href="#members">Back to members</a></p>`; return; }
      view.innerHTML = `
        <p class="no-print"><a href="#members">← Members</a></p>
        <h1 class="no-print">Member card</h1>
        <canvas id="card" width="640" height="380" role="img" aria-label="Member card of ${esc(m.name)}, ${esc(m.id)}"></canvas>
        <p><button class="btn" id="print">Print card</button> <button class="btn ghost" id="download">Download PNG</button></p>`;
      const canvas = $("#card"), c = canvas.getContext("2d");
      c.fillStyle = "#fff"; c.fillRect(0, 0, 640, 380);
      c.fillStyle = "#175e54"; c.fillRect(0, 0, 640, 80);
      c.fillStyle = "#fff"; c.font = "bold 30px sans-serif"; c.fillText("LIBRARY MEMBER CARD", 30, 52);
      c.fillStyle = "#1d2733"; c.font = "bold 34px sans-serif"; c.fillText(m.name, 30, 135, 580);
      c.font = "22px sans-serif";
      c.fillText(`Department: ${m.dept}`, 30, 172, 580);
      c.fillText(`Member ID: ${m.id}`, 30, 204, 580);
      const code = Tools.barcode(m.id);
      const left = (640 - code.width) / 2;
      c.fillStyle = "#000";
      code.bars.forEach(bar => c.fillRect(left + bar.x, 235, bar.width, 100));
      c.textAlign = "center"; c.font = "18px monospace"; c.fillText(m.id, 320, 360);
      c.strokeStyle = "#175e54"; c.lineWidth = 4; c.strokeRect(2, 2, 636, 376);
      $("#print").onclick = () => window.print();
      $("#download").onclick = () => {
        const link = document.createElement("a");
        link.download = `${m.id}.png`;
        link.href = canvas.toDataURL("image/png");
        link.click();
      };
    };

    /* ---------- Printable spine labels ---------- */

    const label = b => `<div class="spine"><b>${esc(b.shelf)}</b><span>${esc(b.category.slice(0, 3).toUpperCase())}</span>
      <span>${esc(b.author.split(" ").pop().slice(0, 3).toUpperCase())}</span><small>${esc(b.id)}</small></div>`;

    screens.labels = function (bookId) {
      const one = bookId && Logic.findBook(db(), bookId);
      view.innerHTML = `
        <p class="no-print"><a href="#catalogue">← Catalogue</a></p>
        <h1 class="no-print">Spine labels</h1>
        <div class="filters no-print">
          ${one ? `<span>${esc(one.title)}: one label for each copy</span>`
            : `<input type="search" id="lq" placeholder="Shelf (A-11), title or category" aria-label="Choose books for labels">`}
          <button class="btn" id="print">Print labels</button>
        </div>
        <p class="muted no-print" id="count"></p><div class="labels" id="sheet"></div>`;
      const draw = () => {
        const q = one ? "" : $("#lq").value.trim().toLowerCase();
        const found = one ? Array(one.copiesTotal).fill(one)
          : db().books.filter(b => !q || b.shelf.toLowerCase() === q || `${b.title} ${b.category}`.toLowerCase().includes(q));
        $("#sheet").innerHTML = found.slice(0, 60).map(label).join("");
        $("#count").textContent = found.length > 60 ? `Showing first 60 of ${found.length}. Type a shelf or title to narrow.` : `${found.length} label(s)`;
      };
      if (!one) $("#lq").oninput = draw;
      $("#print").onclick = () => window.print();
      draw();
    };

    /* ---------- CSV import ---------- */

    actions["csv-import"] = () => {
      let text = "";
      dialog("Import books from CSV", `<p>First line must be:<br><code>${CSV_COLUMNS.join(",")}</code></p>
        <p>Try the file <code>data/sample-books.csv</code>.</p>
        <input type="file" id="csv" accept=".csv,text/csv" aria-label="CSV file">`, "Import", () => {
        const rows = Tools.parseCSV(text);
        if (rows.length < 2) throw new Error("Choose a CSV file that has a header line and at least one book.");
        const head = rows[0].map(h => h.trim().toLowerCase());
        const index = CSV_COLUMNS.map(name => head.indexOf(name.toLowerCase()));
        if (index.includes(-1)) throw new Error("Missing column: " + CSV_COLUMNS[index.indexOf(-1)]);
        const isbns = new Set(db().books.map(b => b.isbn));
        const skipped = [];
        let added = 0;
        rows.slice(1).forEach((row, n) => {
          const book = Object.fromEntries(CSV_COLUMNS.map((name, i) => [name, (row[index[i]] || "").trim()]));
          book.isbn = Logic.cleanISBN(book.isbn);
          book.year = Number(book.year);
          book.copiesTotal = Number(book.copiesTotal);
          const problem = Object.values(book).some(v => v === "") ? "empty field"
            : !Logic.isValidISBN(book.isbn) ? "invalid ISBN"
            : isbns.has(book.isbn) ? "ISBN already exists"
            : !Number.isInteger(book.year) || book.year < 1000 || book.year > new Date().getFullYear() + 1 ? "invalid year"
            : !Number.isInteger(book.copiesTotal) || book.copiesTotal < 1 ? "invalid copies" : "";
          if (problem) { skipped.push(`line ${n + 2}: ${problem}`); return; }
          isbns.add(book.isbn);
          db().books.push({ id: `B${Date.now()}-${n}`, addedAt: Logic.todayISO(), ...book });
          added++;
        });
        commit(`${added} book(s) imported.` + (skipped.length ? ` Skipped ${skipped.length} (${skipped.slice(0, 3).join("; ")})` : ""));
      });
      $("#csv").onchange = async e => { text = e.target.files[0] ? await e.target.files[0].text() : ""; };
    };

    /* ---------- Reservation queue (shown on the book page) ---------- */

    actions.reserve = bookId => {
      const options = db().members.filter(m => m.active)
        .map(m => `<option value="${m.id}">${esc(m.id)} ${esc(m.name)}</option>`).join("");
      dialog("Reserve this book", `<label>Member ID or name
        <input name="memberId" list="members-list" autocomplete="off"></label><datalist id="members-list">${options}</datalist>`,
      "Add to queue", data => {
        Logic.reserveBook(db(), bookId, data.memberId.trim().toUpperCase());
        commit("Added to the reservation queue.");
      });
    };
    actions["cancel-reservation"] = id => { Logic.cancelReservation(db(), id); commit("Reservation removed."); };

    function queueSection(bookId) {
      const queue = Logic.queueFor(db(), bookId);
      return `<section class="card"><h2>Reservation queue</h2><ol class="queue">${queue.map(r => `<li>
        ${esc(Logic.findMember(db(), r.memberId).name)} (${esc(r.memberId)}) · since ${Logic.formatDate(r.at)}
        <button class="btn small ghost" data-act="cancel-reservation" data-id="${r.id}">Remove</button></li>`).join("")}</ol>
        ${queue.length ? "" : "<p>Nobody is waiting.</p>"}
        ${Logic.availableCopies(db(), Logic.findBook(db(), bookId)) < 1
          ? `<button class="btn" data-act="reserve" data-id="${bookId}">Reserve for a member</button>`
          : `<p class="muted">Reservation opens when all copies are issued.</p>`}</section>`;
    }

    /* ---------- Recommended for the member's department ---------- */

    actions["pick-book"] = id => { state.issue.bookId = id; state.issue.bq = ""; render(); };

    function recommendations(member) {
      const list = Tools.recommend(db(), member);
      return `<h2>Recommended for ${esc(member.dept)}</h2><div class="recommend">${list.map(b =>
        `<button type="button" class="btn small ghost" data-act="pick-book" data-id="${b.id}">${esc(b.title)}</button>`).join("")
        || "<span>No suggestions.</span>"}</div>`;
    }

    return { queueSection, recommendations };
  };
})();
