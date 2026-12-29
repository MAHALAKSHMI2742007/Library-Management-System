/* app.js - screens and user actions. The address after # decides which screen is shown. */
(function () {
  "use strict";
  const { $, esc, toast, dialog, table } = UI;
  const L = Logic;
  const view = $("#view");
  const db = () => Store.db;

  // Search / filter / sort choices, remembered while the app is open
  const state = {
    catalogue: { q: "", category: "", avail: "", sort: 1, dir: 1, page: 1 },
    members: { q: "" , page: 1 },
    loans: { q: "", status: "active", from: "", to: "", sort: 3, dir: 1, page: 1 },
    issue: { memberId: "", bookId: "", mq: "", bq: "" }
  };

  const bookTitle = id => (L.findBook(db(), id) || {}).title || "(removed)";
  const memberName = id => (L.findMember(db(), id) || {}).name || "(removed)";
  const matches = (text, q) => text.toLowerCase().includes(q.trim().toLowerCase());

  function commit(message) {
    Store.save();
    render();
    if (message) toast(message);
  }

  function loanBadge(loan) {
    if (loan.returnedAt) return `<span class="badge">Returned</span>`;
    const today = L.todayISO();
    if (L.isOverdue(loan, today)) return `<span class="badge bad">Overdue ${L.diffDays(loan.dueAt, today)}d</span>`;
    return `<span class="badge good">Active</span>`;
  }

  function fineText(loan) {
    if (!loan.returnedAt) {
      const f = L.fineFor(db(), loan, L.todayISO());
      return f.amount ? `₹${f.amount} so far` : "-";
    }
    if (!loan.fine || !loan.fine.amount) return "-";
    return `₹${loan.fine.amount} ${loan.fine.paid ? "(paid)" : "(unpaid)"}`;
  }

  function loanActions(loan) {
    if (!loan.returnedAt) {
      return `<button class="btn small" data-act="return" data-id="${loan.id}">Return</button>
              <button class="btn small ghost" data-act="renew" data-id="${loan.id}">Renew</button>`;
    }
    return loan.fine && !loan.fine.paid
      ? `<button class="btn small" data-act="pay" data-id="${loan.id}">Mark paid</button>` : "";
  }

  /* ---------- Dashboard ---------- */

  function dashboard() {
    const today = L.todayISO();
    const active = db().loans.filter(l => !l.returnedAt);
    const stats = [
      ["Titles", db().books.length],
      ["Copies available", db().books.reduce((n, b) => n + L.availableCopies(db(), b), 0)],
      ["Issued", active.length],
      ["Overdue", active.filter(l => L.isOverdue(l, today)).length],
      ["Members", db().members.length]
    ];
    const dueToday = active.filter(l => l.dueAt === today);
    const days = [6, 5, 4, 3, 2, 1, 0].map(n => L.addDays(today, -n)).map(date => ({
      date,
      issued: db().loans.filter(l => l.issuedAt === date).length,
      returned: db().loans.filter(l => l.returnedAt === date).length
    }));
    const max = Math.max(1, ...days.map(d => Math.max(d.issued, d.returned)));
    const bar = (n, cls) => `<span class="bar ${cls}" style="height:${(n / max) * 100}%"><b>${n || ""}</b></span>`;

    view.innerHTML = `
      <h1>Dashboard</h1>
      <div class="stats">${stats.map(([k, v]) => `<div class="card stat"><b>${v}</b><span>${k}</span></div>`).join("")}</div>
      <div class="grid2">
        <section class="card"><h2>Due today</h2>
          <ul class="list">${dueToday.map(l => `<li><a href="#book/${l.bookId}">${esc(bookTitle(l.bookId))}</a>
            <span>${esc(memberName(l.memberId))}</span></li>`).join("") || "<li>No books are due today.</li>"}</ul>
        </section>
        <section class="card"><h2>Last 7 days</h2>
          <div class="chart" role="img" aria-label="${days.map(d => `${d.date}: ${d.issued} issued, ${d.returned} returned`).join("; ")}">
            ${days.map(d => `<div class="day"><div class="bars">${bar(d.issued, "issued")}${bar(d.returned, "returned")}</div>
              <small>${L.formatDate(d.date).slice(0, 6)}</small></div>`).join("")}
          </div>
          <p class="legend"><i class="issued"></i> Issued <i class="returned"></i> Returned</p>
        </section>
      </div>`;
  }

  /* ---------- Catalogue ---------- */

  function catalogue() {
    const s = state.catalogue;
    const categories = [...new Set(db().books.map(b => b.category))].sort();
    view.innerHTML = `
      <div class="head"><h1>Catalogue</h1><div><button class="btn" data-act="book-form">+ Add book</button>
        <button class="btn ghost" data-act="csv-import">Import CSV</button> <a href="#labels">Spine labels</a></div></div>
      <div class="filters">
        <input type="search" id="q" placeholder="Search title, author or ISBN" aria-label="Search books" value="${esc(s.q)}">
        <select id="category" aria-label="Category"><option value="">All categories</option>
          ${categories.map(c => `<option ${c === s.category ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>
        <select id="avail" aria-label="Availability"><option value="">Any availability</option>
          <option value="yes" ${s.avail === "yes" ? "selected" : ""}>Available</option>
          <option value="no" ${s.avail === "no" ? "selected" : ""}>All issued</option></select>
      </div>
      <div id="results"></div>`;

    const draw = () => {
      const rows = db().books.filter(b => {
        const free = L.availableCopies(db(), b);
        return (matches(`${b.title} ${b.author}`, s.q) || b.isbn.includes(L.cleanISBN(s.q))) &&
          (!s.category || b.category === s.category) &&
          (!s.avail || (s.avail === "yes" ? free > 0 : free === 0));
      });
      table($("#results"), [
        { label: "ISBN", value: b => b.isbn },
        { label: "Title", value: b => b.title, html: b => `<a href="#book/${b.id}">${esc(b.title)}</a>` },
        { label: "Author", value: b => b.author },
        { label: "Category", value: b => b.category },
        { label: "Total", value: b => b.copiesTotal },
        { label: "Available", value: b => L.availableCopies(db(), b) },
        { label: "Actions", html: b => `<button class="btn small ghost" data-act="book-form" data-id="${b.id}">Edit</button>
            <button class="btn small danger" data-act="book-delete" data-id="${b.id}">Delete</button>` }
      ], rows, s, "No books match your search.");
    };
    ["q", "category", "avail"].forEach(id => {
      $("#" + id).oninput = e => { s[id] = e.target.value; s.page = 1; draw(); };
    });
    draw();
  }

  function bookForm(id) {
    const b = id ? L.findBook(db(), id) : { copiesTotal: 1, year: new Date().getFullYear() };
    const field = (name, label, type = "text") =>
      `<label>${label}<input name="${name}" type="${type}" value="${esc(b[name])}"></label>`;
    dialog(id ? "Edit book" : "Add book", `<div class="fields">
      ${field("isbn", "ISBN-10 or ISBN-13")}${field("title", "Title")}${field("author", "Author")}
      ${field("category", "Category")}${field("publisher", "Publisher")}${field("year", "Year", "number")}
      ${field("shelf", "Shelf")}${field("copiesTotal", "Total copies", "number")}</div>`,
    "Save book", data => {
      Object.keys(data).forEach(k => { data[k] = data[k].trim(); });
      if (Object.values(data).some(v => !v)) throw new Error("Please fill in every field.");
      data.isbn = L.cleanISBN(data.isbn);
      if (!L.isValidISBN(data.isbn)) throw new Error("Invalid ISBN: the check digit does not match.");
      if (db().books.some(x => x.isbn === data.isbn && x.id !== id)) throw new Error("A book with this ISBN already exists.");
      data.year = Number(data.year);
      data.copiesTotal = Number(data.copiesTotal);
      if (!Number.isInteger(data.year) || data.year < 1000 || data.year > new Date().getFullYear() + 1) throw new Error("Enter a valid year.");
      if (!Number.isInteger(data.copiesTotal) || data.copiesTotal < 1) throw new Error("Total copies must be 1 or more.");
      const issued = id ? L.activeLoansOfBook(db(), id).length : 0;
      if (data.copiesTotal < issued) throw new Error(`${issued} copies are issued now, so total cannot be lower.`);
      if (id) Object.assign(b, data);
      else db().books.push({ id: "B" + Date.now(), addedAt: L.todayISO(), ...data });
      commit("Book saved.");
    });
  }

  function bookDetail(id) {
    const b = L.findBook(db(), id);
    if (!b) { view.innerHTML = `<p>Book not found. <a href="#catalogue">Back to catalogue</a></p>`; return; }
    const history = db().loans.filter(l => l.bookId === id);
    const info = [["Author", b.author], ["ISBN", b.isbn], ["Category", b.category], ["Publisher", b.publisher],
      ["Year", b.year], ["Shelf", b.shelf], ["Copies", `${L.availableCopies(db(), b)} of ${b.copiesTotal} available`]];
    view.innerHTML = `
      <p><a href="#catalogue">← Catalogue</a></p>
      <div class="head"><h1>${esc(b.title)}</h1><button class="btn" data-act="issue-book" data-id="${b.id}">Issue this book</button></div>
      <dl class="card info">${info.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
      <p><a href="#labels/${b.id}">Print spine labels</a></p>
      ${extras.queueSection(b.id)}
      <h2>Loan history</h2><div id="results"></div>`;
    table($("#results"), [
      { label: "Member", value: l => memberName(l.memberId) },
      { label: "Issued", value: l => l.issuedAt, html: l => L.formatDate(l.issuedAt) },
      { label: "Due", value: l => l.dueAt, html: l => L.formatDate(l.dueAt) },
      { label: "Returned", value: l => l.returnedAt || "", html: l => L.formatDate(l.returnedAt) },
      { label: "Status", html: loanBadge }
    ], history, { sort: 1, dir: -1, page: 1 }, "This book has never been issued.");
  }

  /* ---------- Members ---------- */

  function members() {
    const s = state.members;
    view.innerHTML = `
      <div class="head"><h1>Members</h1><button class="btn" data-act="member-form">+ Register member</button></div>
      <div class="filters"><input type="search" id="q" placeholder="Search name, ID or department" aria-label="Search members" value="${esc(s.q)}"></div>
      <div id="results"></div>`;
    const draw = () => {
      const list = db().members.filter(m => matches(`${m.name} ${m.id} ${m.dept}`, s.q));
      const pages = Math.max(1, Math.ceil(list.length / 9));
      s.page = Math.min(s.page, pages);
      $("#results").innerHTML = `<div class="cards">${list.slice((s.page - 1) * 9, s.page * 9).map(m => {
        const due = L.unpaidFine(db(), m.id);
        return `<article class="card member">
          <span class="badge ${m.active ? "good" : "bad"}">${m.active ? "Active" : "Inactive"}</span>
          <h2>${esc(m.name)}</h2><p><code>${esc(m.id)}</code> · ${esc(m.dept)}</p>
          <p>${esc(m.phone)}<br>${esc(m.email)}</p>
          <p>Books: ${L.activeLoansOfMember(db(), m.id).length} / ${m.limit}${due ? ` · <b class="owed">Fine ₹${due}</b>` : ""}</p>
          <a href="#card/${m.id}">Member card</a>
          <button class="btn small ghost" data-act="member-form" data-id="${m.id}">Edit</button>
          <button class="btn small danger" data-act="member-delete" data-id="${m.id}">Delete</button>
        </article>`;
      }).join("") || "<p>No members found.</p>"}</div>
      <div class="pager"><span>${list.length} member(s)</span><span>
        <button class="btn small ghost" id="prev" ${s.page === 1 ? "disabled" : ""}>Previous</button> Page ${s.page} of ${pages}
        <button class="btn small ghost" id="next" ${s.page === pages ? "disabled" : ""}>Next</button></span></div>`;
      $("#prev").onclick = () => { s.page--; draw(); };
      $("#next").onclick = () => { s.page++; draw(); };
    };
    $("#q").oninput = e => { s.q = e.target.value; s.page = 1; draw(); };
    draw();
  }

  function memberForm(id) {
    const m = id ? L.findMember(db(), id) : { limit: 3, active: true };
    const field = (name, label, type = "text") =>
      `<label>${label}<input name="${name}" type="${type}" value="${esc(m[name])}"></label>`;
    dialog(id ? `Edit ${m.id}` : `Register member (${L.nextMemberId(db())})`, `<div class="fields">
      ${field("name", "Name")}${field("dept", "Department")}${field("phone", "Phone (10 digits)", "tel")}
      ${field("email", "Email", "email")}${field("limit", "Maximum books", "number")}
      <label class="check"><input type="checkbox" name="active" ${m.active ? "checked" : ""}> Active member</label></div>`,
    "Save member", data => {
      const record = {
        name: data.name.trim(), dept: data.dept.trim(), phone: data.phone.trim(),
        email: data.email.trim(), limit: Number(data.limit), active: data.active === "on"
      };
      if (!record.name || !record.dept) throw new Error("Name and department are required.");
      if (!/^\d{10}$/.test(record.phone)) throw new Error("Phone must be 10 digits.");
      if (!/^\S+@\S+\.\S+$/.test(record.email)) throw new Error("Enter a valid email.");
      if (!Number.isInteger(record.limit) || record.limit < 1) throw new Error("Maximum books must be 1 or more.");
      if (id) Object.assign(m, record);
      else db().members.push({ id: L.nextMemberId(db()), joinedAt: L.todayISO(), ...record });
      commit("Member saved.");
    });
  }

  /* Records with loan history are kept, so old reports stay correct */
  function remove(kind, id) {
    const isBook = kind === "books";
    if (db().loans.some(l => (isBook ? l.bookId : l.memberId) === id)) {
      toast(isBook ? "Cannot delete: this book has loan history."
        : "Cannot delete: this member has loan history. Mark them inactive instead.", "bad");
      return;
    }
    dialog("Delete record", "<p>This cannot be undone.</p>", "Delete", () => {
      db()[kind] = db()[kind].filter(x => x.id !== id);
      db().reservations = db().reservations.filter(r => (isBook ? r.bookId : r.memberId) !== id);
      commit("Deleted.");
    });
  }

  /* ---------- Issue / Return ---------- */

  function issue() {
    const s = state.issue;
    view.innerHTML = `
      <h1>Issue / Return</h1>
      <div class="grid2">
        <section class="card"><h2>1. Choose member</h2>
          <input type="search" id="mq" placeholder="Name or member ID" aria-label="Search member" value="${esc(s.mq)}">
          <ul class="pick" id="mlist"></ul></section>
        <section class="card"><h2>2. Choose book</h2>
          <input type="search" id="bq" placeholder="Title or ISBN" aria-label="Search book" value="${esc(s.bq)}">
          <ul class="pick" id="blist"></ul></section>
      </div>
      <div class="card confirm" id="confirm"></div>
      <div id="recommend"></div>
      <h2 id="mheading"></h2><div id="mloans"></div>`;

    const draw = () => {
      const option = (id, key, main, sub) => `<li><button type="button" data-key="${key}" data-id="${id}"
        aria-pressed="${s[key] === id}"><b>${esc(main)}</b><small>${esc(sub)}</small></button></li>`;

      $("#mlist").innerHTML = db().members.filter(m => matches(`${m.name} ${m.id}`, s.mq)).slice(0, 6)
        .map(m => option(m.id, "memberId", m.name, `${m.id} · ${m.dept}${m.active ? "" : " · inactive"}`)).join("") || "<li>No match.</li>";
      $("#blist").innerHTML = db().books.filter(b => matches(`${b.title} ${b.isbn}`, s.bq) || b.id === s.bookId)
        .sort((a, b) => (b.id === s.bookId) - (a.id === s.bookId)).slice(0, 6)
        .map(b => option(b.id, "bookId", b.title, `${b.author} · ${L.availableCopies(db(), b)} available`)).join("") || "<li>No match.</li>";

      view.querySelectorAll(".pick button").forEach(button => {
        button.onclick = () => { s[button.dataset.key] = button.dataset.id; draw(); };
      });

      const member = L.findMember(db(), s.memberId);
      const book = L.findBook(db(), s.bookId);
      const dueAt = L.addDays(L.todayISO(), db().settings.loanDays);
      $("#confirm").innerHTML = member && book
        ? `<p>Issue <b>${esc(book.title)}</b> to <b>${esc(member.name)}</b>. Due date: <b>${L.formatDate(dueAt)}</b></p>
           <button class="btn" data-act="issue-confirm">Confirm issue</button>`
        : "<p>Select a member and a book to continue.</p>";

      $("#recommend").innerHTML = member ? extras.recommendations(member) : "";

      $("#mheading").textContent = member ? `Books with ${member.name}` : "";
      if (member) {
        table($("#mloans"), [
          { label: "Book", value: l => bookTitle(l.bookId) },
          { label: "Due", value: l => l.dueAt, html: l => L.formatDate(l.dueAt) },
          { label: "Status", html: loanBadge },
          { label: "Fine", html: fineText },
          { label: "Actions", html: loanActions }
        ], db().loans.filter(l => l.memberId === member.id && (!l.returnedAt || (l.fine && !l.fine.paid))),
        { sort: 1, dir: 1, page: 1 }, "No books or fines pending.");
      }
    };
    $("#mq").oninput = e => { s.mq = e.target.value; draw(); };
    $("#bq").oninput = e => { s.bq = e.target.value; draw(); };
    draw();
  }

  function returnDialog(id) {
    const loan = L.findLoan(db(), id);
    const fine = L.fineFor(db(), loan, L.todayISO());
    dialog("Return book", `<p><b>${esc(bookTitle(loan.bookId))}</b><br>from ${esc(memberName(loan.memberId))}</p>
      ${fine.amount
        ? `<p class="owed">Overdue by ${fine.days} chargeable day(s). Fine: ₹${fine.amount}</p>
           <label class="check"><input type="checkbox" name="paid"> Fine paid now</label>`
        : "<p>No fine.</p>"}`, "Confirm return", data => {
      L.returnBook(db(), id, data.paid === "on");
      commit("Book returned.");
    });
  }

  /* ---------- Loans ---------- */

  function loans() {
    const s = state.loans;
    const options = [["active", "All active"], ["overdue", "Overdue only"], ["returned", "Returned"], ["all", "Everything"]];
    view.innerHTML = `
      <h1>Loans</h1>
      <div class="filters">
        <input type="search" id="q" placeholder="Search book or member" aria-label="Search loans" value="${esc(s.q)}">
        <select id="status" aria-label="Status">${options.map(([v, t]) => `<option value="${v}" ${s.status === v ? "selected" : ""}>${t}</option>`).join("")}</select>
        <label>Issued from <input type="date" id="from" value="${s.from}"></label>
        <label>to <input type="date" id="to" value="${s.to}"></label>
      </div>
      <div id="results"></div>`;
    const draw = () => {
      const today = L.todayISO();
      const rows = db().loans.filter(l =>
        matches(`${bookTitle(l.bookId)} ${memberName(l.memberId)} ${l.memberId}`, s.q) &&
        (s.status === "all" || (s.status === "active" && !l.returnedAt) ||
          (s.status === "overdue" && L.isOverdue(l, today)) || (s.status === "returned" && l.returnedAt)) &&
        (!s.from || l.issuedAt >= s.from) && (!s.to || l.issuedAt <= s.to));
      table($("#results"), [
        { label: "Book", value: l => bookTitle(l.bookId) },
        { label: "Member", value: l => memberName(l.memberId) },
        { label: "Issued", value: l => l.issuedAt, html: l => L.formatDate(l.issuedAt) },
        { label: "Due", value: l => l.dueAt, html: l => L.formatDate(l.dueAt) },
        { label: "Renewals", value: l => l.renewals },
        { label: "Status", value: l => l.returnedAt ? "Returned" : L.isOverdue(l, today) ? "Overdue" : "Active", html: loanBadge },
        { label: "Fine", value: l => l.returnedAt ? (l.fine ? l.fine.amount : 0) : L.fineFor(db(), l, today).amount, html: fineText },
        { label: "Actions", html: loanActions }
      ], rows, s, "No loans match these filters.");
    };
    ["q", "status", "from", "to"].forEach(id => {
      $("#" + id).oninput = e => { s[id] = e.target.value; s.page = 1; draw(); };
    });
    draw();
  }

  /* ---------- Reports and settings ---------- */

  function reports() {
    const today = L.todayISO();
    const counts = {};
    db().loans.forEach(l => { counts[l.bookId] = (counts[l.bookId] || 0) + 1; });
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 10);
    const overdue = db().loans.filter(l => L.isOverdue(l, today)).sort((a, b) => a.dueAt.localeCompare(b.dueAt));
    const month = state.month || today.slice(0, 7);
    const paid = db().loans.filter(l => l.fine && l.fine.paidAt && l.fine.paidAt.slice(0, 7) === month);
    const unpaid = db().loans.filter(l => l.fine && !l.fine.paid && l.returnedAt.slice(0, 7) === month)
      .reduce((n, l) => n + l.fine.amount, 0);
    const total = paid.reduce((n, l) => n + l.fine.amount, 0);

    const report = (id, title, heads, rows, footer = "") => `
      <section class="card report" id="${id}">
        <div class="head"><h2>${title}</h2><button class="btn small ghost no-print" data-act="print" data-id="${id}">Print</button></div>
        <div class="table-wrap"><table><thead><tr>${heads.map(h => `<th>${h}</th>`).join("")}</tr></thead>
        <tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td data-label="${heads[i]}">${esc(c)}</td>`).join("")}</tr>`).join("")
          || `<tr><td class="empty" colspan="${heads.length}">No records.</td></tr>`}</tbody></table></div>${footer}
      </section>`;

    view.innerHTML = `<h1>Reports</h1><p class="muted no-print">As of ${L.formatDate(today)}</p>
      <p class="no-print"><label>Fine report month <input type="month" id="month" value="${month}" max="${today.slice(0, 7)}"></label></p>` +
      report("r-top", "Top 10 most issued books", ["#", "Title", "Times issued"],
        top.map(([id, n], i) => [i + 1, bookTitle(id), n])) +
      report("r-overdue", "Overdue list", ["Member", "Phone", "Email", "Book", "Due date", "Days late", "Fine"],
        overdue.map(l => {
          const m = L.findMember(db(), l.memberId);
          return [m.name, m.phone, m.email, bookTitle(l.bookId), L.formatDate(l.dueAt),
            L.diffDays(l.dueAt, today), "₹" + L.fineFor(db(), l, today).amount];
        })) +
      report("r-fines", `Monthly fine report: ${month}`, ["Member", "Book", "Paid on", "Amount"],
        paid.map(l => [memberName(l.memberId), bookTitle(l.bookId), L.formatDate(l.fine.paidAt), "₹" + l.fine.amount]),
        `<p><b>Collected: ₹${total}</b> · Still unpaid (returns in this month): ₹${unpaid}</p>`);
    $("#month").onchange = e => { state.month = e.target.value; render(); };
  }

  function settingsForm() {
    const s = db().settings;
    const fields = [["loanDays", "Loan period (days)", 1], ["finePerDay", "Fine per day (₹)", 0],
      ["graceDays", "Grace period (days)", 0], ["maxRenewals", "Maximum renewals", 0]];
    dialog("Library settings", `<div class="fields">${fields.map(([k, label, min]) =>
      `<label>${label}<input type="number" name="${k}" min="${min}" value="${s[k]}"></label>`).join("")}</div>`,
    "Save settings", data => {
      fields.forEach(([k, label, min]) => {
        const n = Number(data[k]);
        if (data[k] === "" || !Number.isInteger(n) || n < min) throw new Error(`${label} must be a whole number, ${min} or more.`);
      });
      fields.forEach(([k]) => { s[k] = Number(data[k]); });
      commit("Settings saved.");
    });
  }

  /* ---------- Button actions ---------- */

  const actions = {
    "book-form": bookForm,
    "book-delete": id => remove("books", id),
    "member-form": memberForm,
    "member-delete": id => remove("members", id),
    "issue-book": id => { state.issue.bookId = id; state.issue.bq = ""; location.hash = "#issue"; },
    "issue-confirm": () => {
      const loan = L.issueBook(db(), state.issue.bookId, state.issue.memberId);
      state.issue.bookId = "";
      commit(`Book issued. Due on ${L.formatDate(loan.dueAt)}.`);
    },
    return: returnDialog,
    renew: id => { const due = L.renewLoan(db(), id); commit(`Renewed. New due date ${L.formatDate(due)}.`); },
    pay: id => { L.payFine(db(), id); commit("Fine marked as paid."); },
    print: id => {
      const section = $("#" + id);
      section.classList.add("printing");
      window.print();
      section.classList.remove("printing");
    },
    settings: settingsForm,
    reset: () => dialog("Reset demo data", "<p>All your changes will be replaced with the demo data.</p>", "Reset", () => {
      Store.reset();
      Object.assign(state.issue, { memberId: "", bookId: "", mq: "", bq: "" });
      commit("Demo data restored.");
    })
  };

  document.addEventListener("click", event => {
    const button = event.target.closest("[data-act]");
    if (!button) return;
    try {
      actions[button.dataset.act](button.dataset.id);
    } catch (e) {
      toast(e.message, "bad"); // library rule errors are shown to the librarian
    }
  });

  /* ---------- Router ---------- */

  const screens = { dashboard, catalogue, book: bookDetail, members, issue, loans, reports };
  const extras = Extras({ view, state, screens, actions, commit, render });

  function render() {
    const [name, id] = location.hash.slice(1).split("/");
    const screen = screens[name] ? name : "dashboard";
    screens[screen](id);
    document.querySelectorAll("nav a").forEach(a => {
      const parent = { book: "catalogue", labels: "catalogue", card: "members" }[screen] || screen;
      const current = a.hash === "#" + parent;
      if (current) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
  }

  window.addEventListener("hashchange", render);
  Store.load();
  render();
})();
