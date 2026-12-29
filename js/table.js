/* table.js - sortable, paginated table */
(function () {
  "use strict";
  const { esc } = UI;

  const PAGE_SIZE = 10;

  /* Sortable, paginated table.
     columns: [{ label, value(row) used for sorting, html(row) optional }]
     state: { sort, dir, page } is kept by the caller so it survives redraws. */
  function table(container, columns, rows, state, emptyText = "Nothing to show.") {
    const sorted = [...rows];
    const col = columns[state.sort];
    if (col && col.value) {
      sorted.sort((a, b) => {
        const x = col.value(a), y = col.value(b);
        const result = typeof x === "number" ? x - y : String(x).localeCompare(String(y));
        return result * state.dir;
      });
    }
    const pages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
    state.page = Math.min(Math.max(1, state.page), pages);
    const shown = sorted.slice((state.page - 1) * PAGE_SIZE, state.page * PAGE_SIZE);

    const head = columns.map((c, i) => {
      if (!c.value) return `<th>${c.label}</th>`;
      const arrow = state.sort === i ? (state.dir === 1 ? " ▲" : " ▼") : "";
      const aria = state.sort === i ? (state.dir === 1 ? "ascending" : "descending") : "none";
      return `<th aria-sort="${aria}"><button class="sort" data-sort="${i}">${c.label}${arrow}</button></th>`;
    }).join("");

    const body = shown.map(row => `<tr>${columns.map(c =>
      `<td data-label="${c.label}">${c.html ? c.html(row) : esc(c.value(row))}</td>`).join("")}</tr>`).join("");

    container.innerHTML = `
      <div class="table-wrap"><table>
        <thead><tr>${head}</tr></thead>
        <tbody>${body || `<tr><td class="empty" colspan="${columns.length}">${esc(emptyText)}</td></tr>`}</tbody>
      </table></div>
      <div class="pager">
        <span>${sorted.length} record(s)</span>
        <span>
          <button class="btn small ghost" data-page="-1" ${state.page === 1 ? "disabled" : ""}>Previous</button>
          Page ${state.page} of ${pages}
          <button class="btn small ghost" data-page="1" ${state.page === pages ? "disabled" : ""}>Next</button>
        </span>
      </div>`;

    container.querySelectorAll("[data-sort]").forEach(button => {
      button.onclick = () => {
        const i = Number(button.dataset.sort);
        state.dir = state.sort === i ? -state.dir : 1;
        state.sort = i;
        table(container, columns, rows, state, emptyText);
      };
    });
    container.querySelectorAll("[data-page]").forEach(button => {
      button.onclick = () => {
        state.page += Number(button.dataset.page);
        table(container, columns, rows, state, emptyText);
      };
    });
  }

  UI.table = table;
})();
