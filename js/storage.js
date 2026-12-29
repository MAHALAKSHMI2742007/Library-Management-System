/* storage.js - loads and saves data in localStorage (keys lib:books, lib:members, lib:loans, lib:settings) */
(function () {
  "use strict";
  const KEYS = ["books", "members", "loans", "settings"];

  const Store = {
    db: null,
    load() {
      try {
        const data = {};
        KEYS.forEach(k => { data[k] = JSON.parse(localStorage.getItem("lib:" + k)); });
        if (KEYS.every(k => data[k])) {
          // Data saved before reservations existed simply starts with an empty queue
          data.reservations = JSON.parse(localStorage.getItem("lib:reservations")) || [];
          this.db = data;
          return;
        }
      } catch (e) {
        console.warn("Could not read saved data, loading demo data.", e);
      }
      this.reset();
    },
    save() {
      try {
        [...KEYS, "reservations"].forEach(k => localStorage.setItem("lib:" + k, JSON.stringify(this.db[k])));
      } catch (e) {
        alert("Could not save. Browser storage is full or blocked.");
      }
    },
    reset() {
      this.db = { ...makeSeed(), reservations: [] };
      this.save();
    }
  };
  window.Store = Store;
})();
