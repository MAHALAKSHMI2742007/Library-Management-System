/* store.js - library data rules: issue, return, renew, fines. No screen code. */
(function (root) {
  "use strict";

  const node = typeof module !== "undefined";
  const Dates = node ? require("./dates.js") : root.Dates;
  const ISBN = node ? require("./isbn.js") : root.ISBN;
  const { todayISO, addDays, diffDays, formatDate } = Dates;
  const { cleanISBN, isValidISBN } = ISBN;

  /* ---------- Lookups ---------- */

  const findBook = (db, id) => db.books.find(b => b.id === id);
  const findMember = (db, id) => db.members.find(m => m.id === id);
  const findLoan = (db, id) => db.loans.find(l => l.id === id);
  const activeLoansOfBook = (db, bookId) => db.loans.filter(l => l.bookId === bookId && !l.returnedAt);
  const activeLoansOfMember = (db, memberId) => db.loans.filter(l => l.memberId === memberId && !l.returnedAt);

  // "Available" is always calculated from loans, so it can never drift.
  const availableCopies = (db, book) => book.copiesTotal - activeLoansOfBook(db, book.id).length;

  // Only fines with money still owed count as unpaid.
  const unpaidFine = (db, memberId) => db.loans
    .filter(l => l.memberId === memberId && l.fine && !l.fine.paid)
    .reduce((total, l) => total + l.fine.amount, 0);

  const nextDue = (db, bookId) => activeLoansOfBook(db, bookId).map(l => l.dueAt).sort()[0] || null;

  const isOverdue = (loan, today) => !loan.returnedAt && diffDays(loan.dueAt, today) > 0;

  function fineFor(db, loan, today) {
    const days = Math.max(0, diffDays(loan.dueAt, today) - db.settings.graceDays);
    return { days, amount: days * db.settings.finePerDay };
  }

  const uid = () => "L" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  /* ---------- Transactions ---------- */

  function issueBook(db, bookId, memberId, today = todayISO()) {
    const book = findBook(db, bookId);
    const member = findMember(db, memberId);
    if (!book || !member) throw new Error("Book or member not found.");
    if (!member.active) throw new Error(`${member.name} is not an active member.`);
    if (activeLoansOfMember(db, memberId).length >= member.limit) {
      throw new Error(`Limit reached (${member.limit} books).`);
    }
    const due = unpaidFine(db, memberId);
    if (due > 0) throw new Error(`Clear the unpaid fine of ₹${due} first.`);
    if (availableCopies(db, book) < 1) {
      const next = nextDue(db, bookId);
      throw new Error("No copies available." + (next ? ` Next expected back on ${formatDate(next)}.` : ""));
    }
    const queue = queueFor(db, bookId);
    const place = queue.findIndex(r => r.memberId === memberId);
    const ahead = place === -1 ? queue.length : place;
    if (availableCopies(db, book) <= ahead) {
      throw new Error(`This copy is reserved for ${findMember(db, queue[0].memberId).name}.`);
    }
    db.reservations = (db.reservations || []).filter(r => !(r.bookId === bookId && r.memberId === memberId));
    const loan = {
      id: uid(), bookId, memberId, issuedAt: today,
      dueAt: addDays(today, db.settings.loanDays),
      returnedAt: null, renewals: 0, fine: null
    };
    db.loans.unshift(loan);
    return loan;
  }

  function returnBook(db, loanId, paid = false, today = todayISO()) {
    const loan = findLoan(db, loanId);
    if (!loan) throw new Error("Loan not found.");
    if (loan.returnedAt) throw new Error("This book has already been returned.");
    const { days, amount } = fineFor(db, loan, today);
    const isPaid = amount === 0 || paid;
    loan.returnedAt = today;
    loan.fine = { days, amount, paid: isPaid, paidAt: isPaid && amount > 0 ? today : null };
    return loan.fine;
  }

  function payFine(db, loanId, today = todayISO()) {
    const loan = findLoan(db, loanId);
    if (!loan || !loan.fine || loan.fine.paid) throw new Error("No unpaid fine on this loan.");
    loan.fine.paid = true;
    loan.fine.paidAt = today;
  }

  function renewLoan(db, loanId, today = todayISO()) {
    const loan = findLoan(db, loanId);
    if (!loan) throw new Error("Loan not found.");
    if (loan.returnedAt) throw new Error("A returned book cannot be renewed.");
    if (isOverdue(loan, today)) throw new Error("Overdue loans cannot be renewed. Please return the book.");
    if (loan.renewals >= db.settings.maxRenewals) {
      throw new Error(`Maximum renewals (${db.settings.maxRenewals}) already used.`);
    }
    if (queueFor(db, loan.bookId).length) throw new Error("Cannot renew: another member has reserved this book.");
    loan.dueAt = addDays(loan.dueAt, db.settings.loanDays);
    loan.renewals++;
    return loan.dueAt;
  }

  /* ---------- Reservation queue (first come, first served) ---------- */

  const queueFor = (db, bookId) => (db.reservations || [])
    .filter(r => r.bookId === bookId && (findMember(db, r.memberId) || {}).active);

  function reserveBook(db, bookId, memberId, today = todayISO()) {
    const book = findBook(db, bookId);
    const member = findMember(db, memberId);
    if (!book || !member) throw new Error("Book or member not found.");
    if (!member.active) throw new Error(`${member.name} is not an active member.`);
    if (availableCopies(db, book) > 0) throw new Error("A copy is available. Issue it instead.");
    if (activeLoansOfBook(db, bookId).some(l => l.memberId === memberId)) throw new Error(`${member.name} already has this book.`);
    db.reservations = db.reservations || [];
    if (db.reservations.some(r => r.bookId === bookId && r.memberId === memberId)) throw new Error(`${member.name} is already in the queue.`);
    db.reservations.push({ id: "R" + uid(), bookId, memberId, at: today });
  }

  function cancelReservation(db, id) {
    db.reservations = (db.reservations || []).filter(r => r.id !== id);
  }

  /* ---------- Member ID like LIB-2026-0142 ---------- */

  function nextMemberId(db, today = todayISO()) {
    const highest = db.members.reduce((max, m) => Math.max(max, Number(m.id.split("-")[2]) || 0), 0);
    return `LIB-${today.slice(0, 4)}-${String(highest + 1).padStart(4, "0")}`;
  }

  const Logic = { todayISO, addDays, diffDays, formatDate, cleanISBN, isValidISBN,
    findBook, findMember, findLoan, activeLoansOfBook, activeLoansOfMember,
    availableCopies, unpaidFine, nextDue, isOverdue, fineFor,
    issueBook, returnBook, payFine, renewLoan, nextMemberId,
    queueFor, reserveBook, cancelReservation };

  if (typeof module !== "undefined") module.exports = Logic;
  else root.Logic = Logic;
})(this);
