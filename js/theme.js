/* theme.js - dark / light theme. The choice is remembered in localStorage (lib:theme). */
(function () {
  "use strict";
  const root = document.documentElement;
  let theme = "light";
  try { theme = localStorage.getItem("lib:theme") || "light"; } catch (e) { /* storage blocked */ }
  root.dataset.theme = theme; // set before the page is drawn, so it does not flash

  document.addEventListener("DOMContentLoaded", () => {
    const button = document.getElementById("theme");
    const label = () => { button.textContent = root.dataset.theme === "dark" ? "☀️ Light" : "🌙 Dark"; };
    button.onclick = () => {
      root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
      try { localStorage.setItem("lib:theme", root.dataset.theme); } catch (e) { /* storage blocked */ }
      label();
    };
    label();
  });
})();
