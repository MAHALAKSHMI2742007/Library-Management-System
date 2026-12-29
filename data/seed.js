/* seed.js - demo data: 5260 books, 265 members and a few loans.
   ISBNs, publisher and year are SAMPLE values made for the demo, not real catalogue records. */
(function (root) {
  "use strict";
  const L = typeof module !== "undefined" ? require("../js/store.js") : root.Logic;

  // "Title|Author" grouped by category
  const CATALOGUE = {
    "Biography": ["Wings of Fire|A.P.J. Abdul Kalam", "The Story of My Experiments with Truth|M.K. Gandhi", "Steve Jobs|Walter Isaacson", "Long Walk to Freedom|Nelson Mandela", "The Diary of a Young Girl|Anne Frank", "I Am Malala|Malala Yousafzai", "Playing It My Way|Sachin Tendulkar", "Einstein: His Life and Universe|Walter Isaacson", "My Journey|A.P.J. Abdul Kalam", "Becoming|Michelle Obama"],
    "Computer Science": ["Introduction to Algorithms|Thomas H. Cormen", "Clean Code|Robert C. Martin", "The C Programming Language|Brian Kernighan", "Operating System Concepts|Abraham Silberschatz", "Database System Concepts|Henry F. Korth", "Computer Networks|Andrew S. Tanenbaum", "Design Patterns|Erich Gamma", "Eloquent JavaScript|Marijn Haverbeke", "Artificial Intelligence: A Modern Approach|Stuart Russell", "The Pragmatic Programmer|Andrew Hunt"],
    "Fiction": ["Malgudi Days|R.K. Narayan", "The Guide|R.K. Narayan", "Train to Pakistan|Khushwant Singh", "The God of Small Things|Arundhati Roy", "To Kill a Mockingbird|Harper Lee", "Nineteen Eighty-Four|George Orwell", "The Alchemist|Paulo Coelho", "Pride and Prejudice|Jane Austen", "The Blue Umbrella|Ruskin Bond", "The White Tiger|Aravind Adiga"],
    "Science": ["A Brief History of Time|Stephen Hawking", "Cosmos|Carl Sagan", "The Selfish Gene|Richard Dawkins", "The Gene|Siddhartha Mukherjee", "Silent Spring|Rachel Carson", "The Origin of Species|Charles Darwin", "Sapiens|Yuval Noah Harari", "Astrophysics for People in a Hurry|Neil deGrasse Tyson", "The Elegant Universe|Brian Greene", "Six Easy Pieces|Richard Feynman"],
    "Mathematics": ["Higher Engineering Mathematics|B.S. Grewal", "Discrete Mathematics and Its Applications|Kenneth Rosen", "How to Solve It|G. Polya", "The Man Who Knew Infinity|Robert Kanigel", "Fermat's Last Theorem|Simon Singh", "Linear Algebra and Its Applications|Gilbert Strang", "Probability and Statistics|Morris DeGroot", "Calculus|James Stewart", "A Mathematician's Apology|G.H. Hardy", "Flatland|Edwin Abbott"],
    "Management": ["The 7 Habits of Highly Effective People|Stephen Covey", "Good to Great|Jim Collins", "The Lean Startup|Eric Ries", "Atomic Habits|James Clear", "Deep Work|Cal Newport", "Principles of Marketing|Philip Kotler", "The Goal|Eliyahu Goldratt", "Zero to One|Peter Thiel", "Drive|Daniel Pink", "Start with Why|Simon Sinek"]
  };

  const MEMBERS = [
    ["Ravi Kumar", "CSE"], ["Priya Sharma", "CSE"], ["Arun Prakash", "IT"], ["Divya Lakshmi", "ECE"], ["Karthik Raja", "MECH"],
    ["Sneha Menon", "BCA"], ["Vignesh S", "CSE"], ["Aishwarya R", "MBA"], ["Mohammed Irfan", "IT"], ["Harini V", "Maths"],
    ["Suresh Babu", "ECE"], ["Nandhini K", "BCA"], ["Joseph Antony", "Physics"], ["Keerthana M", "CSE"], ["Ganesh P", "MBA"]
  ];

  // [book number, member number, issued days ago, returned days ago or null, fine paid]
  const LOANS = [
    [0, 0, 20, null], [10, 1, 14, null], [20, 2, 5, null], [11, 3, 3, null], [30, 4, 25, null],
    [40, 5, 1, null], [12, 6, 0, null], [53, 7, 14, null], [0, 8, 6, null], [17, 9, 2, null],
    [11, 10, 30, 4, true], [0, 11, 28, 16, true], [10, 12, 22, 2, false], [20, 13, 12, 6, true],
    [11, 1, 9, 1, true], [0, 2, 40, 30, true], [21, 4, 35, 22, true], [53, 0, 18, 5, true]
  ];

  // Makes a 13-digit ISBN with a correct check digit
  function makeISBN(n) {
    const base = "978817" + String(100000 + n).slice(-6);
    let sum = 0;
    for (let i = 0; i < 12; i++) sum += Number(base[i]) * (i % 2 ? 3 : 1);
    return base + ((10 - (sum % 10)) % 10);
  }

  // 5200 extra MADE-UP books so search, sorting and pagination can be shown with a large catalogue
  const PREFIXES = ["Introduction to", "Fundamentals of", "Principles of", "Essentials of", "A Guide to", "Advanced", "Applied", "Modern", "Understanding", "Exploring", "Handbook of", "Studies in", "Perspectives on", "The Story of"];
  const TOPICS = {
    "Biography": "Great Leaders|Indian Scientists|Freedom Fighters|Famous Authors|Sports Champions|Social Reformers|Inventors|Entrepreneurs|Artists|Musicians|Teachers|Explorers|Doctors|Engineers|Poets|Philosophers|Astronauts|Women Pioneers|Rural Heroes|Young Achievers",
    "Computer Science": "Programming|Data Structures|Algorithms|Databases|Networking|Operating Systems|Web Design|Cloud Computing|Cyber Security|Machine Learning|Software Testing|Compilers|Computer Graphics|Mobile Apps|Data Mining|Digital Logic|Python|Java|JavaScript|Software Design",
    "Fiction": "Village Tales|City Lives|The Monsoon|Family Ties|The River|Lost Letters|The Old House|Night Trains|The Sea|Hill Stations|Friendship|School Days|The Market|Summer Holidays|The Forest|Long Journeys|The Festival|Neighbours|The Library|Homecoming",
    "Science": "Physics|Chemistry|Biology|Astronomy|Ecology|Genetics|Geology|Climate|Energy|Optics|Microbes|Botany|Zoology|Oceans|Materials|Electricity|Space Travel|The Human Body|Evolution|Nanoscience",
    "Mathematics": "Algebra|Geometry|Calculus|Statistics|Probability|Trigonometry|Number Theory|Set Theory|Graph Theory|Logic|Matrices|Vectors|Differential Equations|Numerical Methods|Combinatorics|Topology|Optimisation|Real Analysis|Measurement|Mental Arithmetic",
    "Management": "Leadership|Marketing|Finance|Human Resources|Operations|Strategy|Accounting|Economics|Retail|Logistics|Communication|Teamwork|Project Planning|Quality Control|Negotiation|Time Management|Business Law|Start-ups|Sales|Decision Making"
  };
  const FIRST = ["Anand", "Bhavani", "Charles", "Deepa", "Elango", "Fathima", "George", "Hema", "Indira", "Jagan", "Kavitha", "Lakshmi", "Manoj", "Nisha", "Prakash", "Revathi", "Selvam", "Thomas", "Uma", "Vasanth"];
  const LAST = ["Raman", "Iyer", "Nair", "Das", "Fernando", "Khan", "Reddy", "Pillai", "Gupta", "Joseph", "Menon", "Rao", "Bose"];

  function extraBooks(count, start, today) {
    const categories = Object.keys(TOPICS);
    return Array.from({ length: count }, (_, i) => {
      const c = i % categories.length;
      const k = Math.floor(i / categories.length);
      const n = start + i;
      const topic = TOPICS[categories[c]].split("|")[Math.floor(k / PREFIXES.length) % 20];
      const volume = Math.floor(k / (PREFIXES.length * 20)) + 1;
      return {
        id: "B" + String(n + 1).padStart(4, "0"), isbn: makeISBN(n + 1),
        title: `${PREFIXES[k % PREFIXES.length]} ${topic}, Vol. ${volume}`,
        author: `${FIRST[(k + c) % FIRST.length]} ${LAST[(k * 3 + c) % LAST.length]}`,
        category: categories[c], publisher: "Sample Press", year: 2000 + (n % 24),
        shelf: "ABCDEF"[c] + "-" + ((n % 40) + 11), copiesTotal: 2 + (n % 3), addedAt: L.addDays(today, -90)
      };
    });
  }

  function makeSeed(today = L.todayISO()) {
    const books = [];
    Object.entries(CATALOGUE).forEach(([category, list], c) => {
      list.forEach(entry => {
        const [title, author] = entry.split("|");
        const n = books.length;
        books.push({
          id: "B" + String(n + 1).padStart(3, "0"), isbn: makeISBN(n + 1), title, author, category,
          publisher: "Sample Press", year: 2000 + (n % 24), shelf: "ABCDEF"[c] + "-" + ((n % 10) + 1),
          copiesTotal: 2 + (n % 3), addedAt: L.addDays(today, -90)
        });
      });
    });

    books.push(...extraBooks(5200, books.length, today));

    // 250 extra MADE-UP members
    const depts = ["CSE", "IT", "ECE", "MECH", "BCA", "MBA", "Maths", "Physics"];
    const extraMembers = Array.from({ length: 250 }, (_, i) => [`${FIRST[i % FIRST.length]} ${LAST[i % LAST.length]}`, depts[i % depts.length]]);

    const members = [...MEMBERS, ...extraMembers].map(([name, dept], i) => ({
      id: `LIB-${today.slice(0, 4)}-${String(142 + i).padStart(4, "0")}`, name, dept,
      phone: "9000000" + String(i + 1).padStart(3, "0"),
      email: name.toLowerCase().replace(/[^a-z]+/g, ".") + "@example.com",
      limit: 3, active: i !== 14, joinedAt: L.addDays(today, -60)
    }));

    const settings = { loanDays: 14, finePerDay: 2, graceDays: 1, maxRenewals: 2 };
    const loans = LOANS.map(([b, m, ago, back, paid], i) => {
      const issuedAt = L.addDays(today, -ago);
      const loan = {
        id: "L" + (i + 1), bookId: books[b].id, memberId: members[m].id, issuedAt,
        dueAt: L.addDays(issuedAt, settings.loanDays), returnedAt: null, renewals: 0, fine: null
      };
      if (back !== null) {
        loan.returnedAt = L.addDays(today, -back);
        const { days, amount } = L.fineFor({ settings }, loan, loan.returnedAt);
        loan.fine = { days, amount, paid: amount === 0 || paid, paidAt: paid && amount ? loan.returnedAt : null };
      }
      return loan;
    });

    return { books, members, loans, settings };
  }

  if (typeof module !== "undefined") module.exports = makeSeed;
  else root.makeSeed = makeSeed;
})(this);
