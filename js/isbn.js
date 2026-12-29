/* isbn.js - ISBN-10 and ISBN-13 check-digit validation */
(function (root) {
  "use strict";

  /* ---------- ISBN validation ---------- */

  const cleanISBN = value => String(value).replace(/[\s-]/g, "").toUpperCase();

  function isValidISBN(value) {
    const s = cleanISBN(value);
    if (/^\d{9}[\dX]$/.test(s)) {
      // ISBN-10: weights 10..1, total must divide by 11
      let sum = 0;
      for (let i = 0; i < 10; i++) sum += (10 - i) * (s[i] === "X" ? 10 : Number(s[i]));
      return sum % 11 === 0;
    }
    if (/^\d{13}$/.test(s)) {
      // ISBN-13: weights 1,3,1,3..., total must divide by 10
      let sum = 0;
      for (let i = 0; i < 13; i++) sum += Number(s[i]) * (i % 2 ? 3 : 1);
      return sum % 10 === 0;
    }
    return false;
  }

  const ISBN = { cleanISBN, isValidISBN };

  if (typeof module !== "undefined") module.exports = ISBN;
  else root.ISBN = ISBN;
})(this);
