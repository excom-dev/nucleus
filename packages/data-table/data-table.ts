import type { DataTh } from "./data-th";
import { Nucleus } from "@excom-dev/nucleus";
import {
  getChildren,
  replaceNonTemplateChildren,
} from "@excom-dev/uikit-utils";

type TDataThElement = typeof DataTh.CustomElement;

const determineSortNumber = (input: number) =>
  input === 0 ? 0 : input > 0 ? 1 : -1;

const SORTER_MAP = {
  asc: {
    string: (a: string, b: string) => a.localeCompare(b),
    number: (a: string, b: string) =>
      determineSortNumber(parseFloat(a) - parseFloat(b)),
    date: (a: string, b: string) =>
      determineSortNumber(new Date(b).getTime() - new Date(a).getTime()),
  },
  desc: {
    string: (a: string, b: string) => b.localeCompare(a),
    number: (a: string, b: string) =>
      determineSortNumber(parseFloat(b) - parseFloat(a)),
    date: (a: string, b: string) =>
      determineSortNumber(new Date(a).getTime() - new Date(b).getTime()),
  },
};

type Directions = keyof typeof SORTER_MAP;
type SortableTypes = keyof typeof SORTER_MAP.asc;

/**
 * Sortable, filterable table built from plain custom tags. `<data-table>`
 * and `<data-th>` are the only registered elements — `<data-thead>`,
 * `<data-tbody>`, `<data-tr>`, `<data-td>`, `<data-tfoot>`, and `<data-tf>`
 * are inert structural tags styled by this package's CSS as
 * `display: table-*` (or via the equivalent `.atom-data-*` classes); they
 * carry no behavior of their own.
 *
 * @summary Sortable / filterable data table — plain tags, one behavior owner.
 *
 * @descendant data-th - Sortable column header. Clicking toggles its
 *   `sort-by` and fires `data-th-sort`, which becomes the active column.
 * @descendant data-tbody - Required row container. Sorting and filtering
 *   both operate on its `data-tr` children.
 * @descendant data-tr - Row, direct child of `data-tbody`. Gets `.hidden`
 *   toggled by `filter-value`.
 * @descendant data-td - Cell within a `data-tr`, read as sortable / CSV
 *   cell content.
 *
 * @listens data-th-sort - Bubbled up from a descendant `data-th` when its
 *   `sort-by` changes. Sets that header as the active sort column
 *   (clearing `sort-by` from the previously active one) and emits
 *   `data-table-sort`.
 * @listens data-table-export - Dispatch this at the element to build a CSV
 *   from its `data-tr` / `data-td` / `data-th` text content and download
 *   it (no default action to prevent — this listener always runs).
 * @listens data-table-filter - Sets `filter-value` / `filter-casing` from
 *   `event.detail`. Shape: `{ filterValue?: string, filterCasing?: boolean }`.
 *   Omitted fields keep their current values. Pair with `<event-handler
 *   fire-event="data-table-filter">` and form fields named
 *   `detail.filterValue` / `detail.filterCasing` for live search.
 *
 * @fires data-table-sort - Cancelable. Dispatched when the active sort
 *   column / direction changes: on connect (if a `data-th` already has
 *   `sort-by`) and after every `data-th-sort`. Call `preventDefault()` to
 *   take over sorting yourself.
 * @fires data-table-render - Cancelable, does not bubble. Dispatched after
 *   the default sort with `event.detail` set to the resorted array of
 *   `data-tr` elements. Call `preventDefault()` to place the rows into the
 *   DOM yourself (e.g. to animate the reorder).
 *
 * @default-action data-table-sort - Reads `sort-by` / `column-type` off
 *   the active `data-th`, sorts `data-tbody`'s `data-tr` children by that
 *   column, and emits `data-table-render` with the sorted rows.
 * @default-action data-table-render - Replaces `data-tbody`'s children
 *   with `event.detail` (the sorted rows).
 */
export const DataTable = Nucleus({
  tag: "data-table",
  props: {
    // options
    /**
     * @option
     * Hides `data-tr` rows (by toggling `.hidden`) whose text content
     * doesn't include this value. Case-insensitive unless `filter-casing`
     * is set. Unset / empty clears the filter.
     */
    filterValue: String,
    /**
     * @option
     * Match `filter-value` case-sensitively instead of the default
     * case-insensitive comparison.
     */
    filterCasing: Boolean,
    // private state — not part of the public API
    activeDataTh: {
      type: HTMLElement,
      store: "weak",
    },
    dataTbody: {
      type: HTMLElement,
      store: "weak",
    },
  },
})
  .onConnected((element) => {
    const activeDataTh = element.querySelector(
      "data-th[sort-by]"
    ) as unknown as TDataThElement;
    const dataTbody = element.querySelector("data-tbody") as HTMLElement;

    return {
      ...(dataTbody && { dataTbody }),
      ...(activeDataTh && { activeDataTh, emit: ["data-table-sort"] }),
    };
  })
  .onEvent("data-th-sort", (_, e) => {
    e.stopPropagation();
    return {
      activeDataTh: e.target as TDataThElement,
      emit: ["data-table-sort"],
    };
  })
  .onPropChanged("activeDataTh", (_, previous) => {
    previous?.activeDataTh?.removeAttribute("sort-by");
  })
  .onEventDefault("data-table-sort", ({ activeDataTh, dataTbody }) => {
    if (!activeDataTh || !dataTbody) return {};
    // Need to use attributes on TH instead of properties because elements may not
    // be connected yet when this sorting logic is run on table.onConnected()
    const sortBy = (activeDataTh.getAttribute("sort-by") ||
      "desc") as Directions;
    const columnType = activeDataTh.getAttribute(
      "column-type"
    ) as SortableTypes;
    // If it's valid to have nested data tables, then selector will need to change
    // to "> data-thead > data-th"
    const sortedIndex = [...activeDataTh.parentElement!.children].indexOf(
      activeDataTh
    );
    // Problem right now is that because data-table isn't a native <table> element, the dome doesn't render a <tbody> element.
    const children = getChildren(dataTbody).otherChildren;
    if (children?.length && columnType) {
      const trs = [...children];
      const sortFn = SORTER_MAP[sortBy][columnType];
      // If needed, consider not resorting the elements, but just using css `order` property
      const resortedTrs = trs.sort((a, b) => {
        const aVal = a?.children?.[sortedIndex]?.textContent?.trim() ?? "";
        const bVal = b?.children?.[sortedIndex]?.textContent?.trim() ?? "";
        return sortFn(aVal, bVal);
      });
      return {
        emit: [
          "data-table-render",
          {
            detail: resortedTrs,
            bubbles: false,
          },
        ],
      };
    }
  })
  .onEventDefault("data-table-render", ({ dataTbody }, { detail }) => {
    replaceNonTemplateChildren(dataTbody as Element, detail);
  })
  .onEvent("data-table-export", (element) => {
    const separator = ",";
    // Select rows from table_id
    const rows = element.querySelectorAll("data-tr");
    // Construct csv
    const csv: string[] = [];
    for (let i = 0; i < rows.length; i++) {
      const row: string[] = [],
        cols = rows[i].querySelectorAll(
          "data-td, data-th"
        ) as NodeListOf<HTMLElement> | null;
      if (cols) {
        for (let j = 0; j < cols.length; j++) {
          // Clean innertext to remove multiple spaces and jumpline (break csv)
          let data = cols[j].innerText
            .replace(/(\r\n|\n|\r)/gm, "")
            .replace(/(\s\s)/gm, " ");
          // Escape double-quote with double-double-quote (see https://stackoverflow.com/questions/17808511/properly-escape-a-double-quote-in-csv)
          data = data.replace(/"/g, '""');
          // Push escaped string
          row.push('"' + data + '"');
        }
        csv.push(row.join(separator));
      }
    }
    const csv_string = csv.join("\n");
    // Download it
    const filename = "export_table_" + new Date().toLocaleDateString() + ".csv";
    const link = document.createElement("a");
    link.style.display = "none";
    link.setAttribute("target", "_blank");
    link.setAttribute(
      "href",
      "data:text/csv;charset=utf-8," + encodeURIComponent(csv_string)
    );
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  })
  .onPropChanged(["filterValue", "filterCasing"], (element) => {
    const { filterValue, filterCasing } = element;
    const trs = [
      ...element.querySelectorAll("data-tbody > data-tr"),
    ] as HTMLElement[];
    if (filterValue) {
      trs.forEach((tr) =>
        tr.classList.toggle(
          "hidden",
          !(filterCasing
            ? tr.innerText.replace(/\t/g, " ").includes(filterValue)
            : tr.innerText
                .toLowerCase()
                .replace(/\t/g, " ")
                .includes(filterValue.toLowerCase()))
        )
      );
    } else {
      trs.forEach((tr) => tr.classList.remove("hidden"));
    }
  })
  .onEvent("data-table-filter", ({ filterValue, filterCasing }, event) => {
    event.stopPropagation();
    return {
      filterValue: event.detail?.filterValue ?? filterValue,
      filterCasing: event.detail?.filterCasing ?? filterCasing,
    };
  });
