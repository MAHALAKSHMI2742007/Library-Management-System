# Library Management System

> My Web Development Individual Project (Project 34) · HTML5 · CSS3 · Vanilla JavaScript (no frameworks)

A librarian-facing app to catalogue books, register members, issue and return copies, renew loans, calculate fines and print reports. There is no backend: data lives in `localStorage` and is joined in code.

## Live Demo
- Netlify: https://library-management-system-aznu.netlify.app
- Vercel: https://library-management-system-five-lake.vercel.app
- GitHub: https://github.com/MAHALAKSHMI2742007/Library-Management-System

## Features
- [x] Book add, edit and delete with ISBN-10 / ISBN-13 check-digit validation and duplicate-ISBN protection
- [x] Member add, edit and delete with generated IDs (`LIB-2026-0407`), borrow limit, active flag and card view
- [x] Issue flow that enforces every rule: member exists and is active, under the limit, no unpaid fine, a copy is available. Otherwise it shows a specific message such as "No copies available. Next expected back on 06 Jan 2027."
- [x] Return flow with a grace period, fine calculation (₹2/day, configurable) and a "Fine paid now" option
- [x] Renewal (+14 days) when not overdue and under the maximum renewals
- [x] Search, filters (category, availability, loan status, issue-date range), table sorting and pagination
- [x] Dashboard counters, "due today" list and a 7-day issue/return chart (HTML and CSS, no library)
- [x] Reports: top 10 most issued, overdue list with contacts, fines collected this month, each printable on its own
- [x] 5260 demo books (60 real titles and 5200 made-up ones) and 265 demo members, plus a **Reset demo data** button
- [x] Stretch goals: member card with Canvas barcode, reservation queue, monthly fine report, printable spine labels, CSV book import, department recommendations
- [x] Dark and light theme button (remembered)
- [x] Responsive: tables become cards on phones

## How it works
```
   select member ──┐
                   ├─► issueBook() checks every rule ──► OK ────► create loan (due = today + 14)
   select book ────┘                                └──► error ─► specific message, nothing changes

   return ─► (overdue days − grace days) × fine per day ─► loan.fine { days, amount, paid }
   renew  ─► not overdue AND renewals < max ─► dueAt + 14 days
```

**Key design rule:** "copies available" is never stored. It is always `copiesTotal − active loans`, so it cannot drift out of sync.

**Dates** are `YYYY-MM-DD` strings calculated at 12:00 UTC (`js/dates.js`), so time zones and daylight saving do not move a due date.

## Project structure
```
index.html
css/style.css        design
css/responsive.css   mobile and print views
js/theme.js          dark / light theme
js/dates.js          date maths
js/isbn.js           ISBN check
js/store.js          issue, return, renew, fines
js/storage.js        localStorage load, save and reset
js/table.js          sortable, paginated table
js/ui.js             popups and messages
js/app.js            screens, routing, events
js/tools.js          CSV reading, barcode, recommendations
js/extras.js         screens for the stretch goals
data/sample-books.csv  sample file for CSV import
data/seed.js         demo books, members and loans
tests/test.js        automated tests (Node)
netlify.toml         Netlify settings
vercel.json          Vercel settings
.gitignore           files Git should skip
```

## How to run
1. Double-click `index.html`. No server or installation is needed.
2. Run the tests: `node tests/test.js` (needs Node.js).

## Testing
15 tests cover: ISBN check digits, seed data, date calculation, inactive member, borrow limit, no copies, unpaid fine, returning 5 days late (4 × ₹2 = ₹8), renewing twice then failing the third time, member ID format, and 50 random issue/return actions showing `available + active loans = total`, reservation queue order, CSV reading, barcode and recommendations.

## Notes
- Sample data is for demonstration. ISBNs are generated with valid check digits, and publishers and years are sample values, not real catalogue records.

## Author
| Name | Role |
|---|---|
| Mahalakshmi | Individual project |
