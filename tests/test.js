/* Run with:  node tests/test.js  */
const assert = require("assert");
const L = require("../js/store.js");
const makeSeed = require("../data/seed.js");

const TODAY = "2026-12-23";
let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log("PASS  " + name);
}

// A clean library: seed data without any loans
function fresh() {
  const db = makeSeed(TODAY);
  db.loans = [];
  return db;
}
const member = db => db.members[0].id;

test("ISBN-10 and ISBN-13 check digits", () => {
  assert(L.isValidISBN("978-81-7371-146-6"));
  assert(L.isValidISBN("0306406152"));
  assert(L.isValidISBN("080442957X"));
  assert(!L.isValidISBN("9788173711467"));
  assert(!L.isValidISBN("12345"));
});

test("seed has 5260 books, 265 members, valid and unique ISBNs", () => {
  const db = makeSeed(TODAY);
  assert.strictEqual(db.books.length, 5260);
  assert.strictEqual(db.members.length, 265);
  assert(db.members.every(m => /^\d{10}$/.test(m.phone)));
  assert.strictEqual(new Set(db.members.map(m => m.email)).size, 265);
  assert(db.books.every(b => L.isValidISBN(b.isbn)));
  assert.strictEqual(new Set(db.books.map(b => b.isbn)).size, 5260);
  assert.strictEqual(new Set(db.books.map(b => b.title)).size, 5260);
  assert.strictEqual(new Set(db.books.map(b => b.id)).size, 5260);
  assert(db.books.every(b => L.availableCopies(db, b) >= 0));
});

test("inactive member is refused", () => {
  const db = fresh();
  db.members[0].active = false;
  assert.throws(() => L.issueBook(db, "B001", member(db), TODAY), /not an active member/);
});

test("member at borrow limit is refused", () => {
  const db = fresh();
  ["B001", "B002", "B003"].forEach(b => L.issueBook(db, b, member(db), TODAY));
  assert.throws(() => L.issueBook(db, "B004", member(db), TODAY), /Limit reached/);
});

test("unavailable book shows next expected date", () => {
  const db = fresh();
  db.books[0].copiesTotal = 1;
  L.issueBook(db, "B001", member(db), TODAY);
  assert.throws(() => L.issueBook(db, "B001", db.members[1].id, TODAY), /No copies available.*06 Jan 2027/);
});

test("5 days late = 4 chargeable days = Rs 8, unpaid fine blocks issue", () => {
  const db = fresh();
  const loan = L.issueBook(db, "B001", member(db), TODAY);
  const fine = L.returnBook(db, loan.id, false, L.addDays(loan.dueAt, 5));
  assert.strictEqual(fine.days, 4);
  assert.strictEqual(fine.amount, 8);
  assert.throws(() => L.issueBook(db, "B002", member(db), TODAY), /unpaid fine of ₹8/);
  L.payFine(db, loan.id, TODAY);
  assert(L.issueBook(db, "B002", member(db), TODAY));
});

test("on-time return does not block the next issue", () => {
  const db = fresh();
  const loan = L.issueBook(db, "B001", member(db), TODAY);
  L.returnBook(db, loan.id, false, TODAY);
  assert(L.issueBook(db, "B002", member(db), TODAY));
  assert.throws(() => L.returnBook(db, loan.id), /already been returned/);
});

test("renew twice, third time fails; overdue cannot renew", () => {
  const db = fresh();
  const loan = L.issueBook(db, "B001", member(db), TODAY);
  L.renewLoan(db, loan.id, TODAY);
  L.renewLoan(db, loan.id, TODAY);
  assert.strictEqual(loan.dueAt, L.addDays(TODAY, 42));
  assert.throws(() => L.renewLoan(db, loan.id, TODAY), /Maximum renewals/);
  const other = L.issueBook(db, "B002", member(db), TODAY);
  assert.throws(() => L.renewLoan(db, other.id, L.addDays(other.dueAt, 1)), /Overdue/);
});

test("date maths across month, year and leap day", () => {
  assert.strictEqual(L.addDays("2026-12-25", 14), "2027-01-08");
  assert.strictEqual(L.addDays("2028-02-28", 1), "2028-02-29");
  assert.strictEqual(L.diffDays("2026-12-31", "2027-01-01"), 1);
});

test("availability never drifts after 50 random issue/return actions", () => {
  const db = fresh();
  for (let i = 0; i < 50; i++) {
    const open = db.loans.filter(l => !l.returnedAt);
    if (open.length && Math.random() < 0.4) {
      L.returnBook(db, open[Math.floor(Math.random() * open.length)].id, true, TODAY);
    } else {
      try {
        L.issueBook(db, db.books[Math.floor(Math.random() * 5)].id, db.members[Math.floor(Math.random() * 14)].id, TODAY);
      } catch (e) { /* a rule refused it, which is fine */ }
    }
    db.books.forEach(b => {
      const free = L.availableCopies(db, b);
      assert(free >= 0);
      assert.strictEqual(free + L.activeLoansOfBook(db, b.id).length, b.copiesTotal);
    });
  }
});

test("member ID format", () => {
  assert.strictEqual(L.nextMemberId(makeSeed(TODAY), TODAY), "LIB-2026-0407");
});

test("reservation queue: first in line gets the copy, renewal blocked", () => {
  const db = fresh();
  db.books[0].copiesTotal = 1;
  const [a, b, c] = db.members.map(m => m.id);
  const loan = L.issueBook(db, "B001", a, TODAY);
  L.reserveBook(db, "B001", b, TODAY);
  assert.throws(() => L.reserveBook(db, "B001", b, TODAY), /already in the queue/);
  assert.throws(() => L.renewLoan(db, loan.id, TODAY), /reserved/);
  L.returnBook(db, loan.id, true, TODAY);
  assert.throws(() => L.issueBook(db, "B001", c, TODAY), /reserved for/);
  assert(L.issueBook(db, "B001", b, TODAY));
  assert.strictEqual(L.queueFor(db, "B001").length, 0);
});

const Tools = require("../js/tools.js");

test("CSV reading with quotes and commas", () => {
  assert.deepStrictEqual(Tools.parseCSV('a,b\r\n"x, y","say ""hi"""\n'), [["a", "b"], ["x, y", 'say "hi"']]);
});

test("barcode works for a member ID", () => {
  assert.strictEqual(Tools.barcode("LIB-2026-0142").bars.length, 15 * 5);
});

test("recommendations follow the department", () => {
  const db = makeSeed(TODAY);
  const list = Tools.recommend(db, db.members[0]);
  assert.strictEqual(list.length, 5);
  assert(list.every(b => b.category === "Computer Science"));
});

console.log(`\nAll ${passed} tests passed.`);
