/* ui.js - small helpers shared by all screens: safe HTML, messages, dialogs */
(function () {
  "use strict";

  const $ = (selector, parent = document) => parent.querySelector(selector);

  // Always escape user text before putting it in HTML
  const esc = value => String(value ?? "").replace(/[&<>"']/g,
    c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function toast(message, type = "ok") {
    const box = $("#toast");
    box.textContent = message;
    box.className = "show " + type;
    clearTimeout(box.timer);
    box.timer = setTimeout(() => { box.className = ""; }, 4500);
  }

  // Popup with a form. onSubmit may throw an Error, which is shown inside the popup.
  function dialog(title, bodyHTML, okLabel, onSubmit) {
    const d = $("#dialog");
    d.innerHTML = `<form novalidate>
      <h2>${esc(title)}</h2>${bodyHTML}
      <p class="error" role="alert"></p>
      <div class="actions">
        <button type="button" class="btn ghost" data-close>Cancel</button>
        <button class="btn">${esc(okLabel)}</button>
      </div></form>`;
    $("[data-close]", d).onclick = () => d.close();
    $("form", d).onsubmit = event => {
      event.preventDefault();
      try {
        onSubmit(Object.fromEntries(new FormData(event.target)));
        d.close();
      } catch (e) {
        $(".error", d).textContent = e.message;
      }
    };
    d.showModal();
  }

  window.UI = { $, esc, toast, dialog };
})();
