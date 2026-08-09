import { Nucleus } from "@excom-dev/nucleus";

/**
 * Sortable column header. Clicking toggles `sort-by` between `asc` /
 * `desc`; the parent `<data-table>` listens for the resulting
 * `data-th-sort` event to drive sorting and to track which header is
 * active. Renders no chrome of its own — style via `.atom-data-th` or the
 * sort-direction indicators in `data-table`'s stylesheet.
 *
 * @summary Sortable column header — click toggles sort direction.
 *
 * @fires data-th-sort - Dispatched whenever `sort-by` is set, whether by a
 *   click or programmatically. Bubbles to the parent `<data-table>`.
 */
export const DataTh = Nucleus({
  tag: "data-th",
  props: {
    /**
     * @option
     * Sort comparator to use for this column's cell values.
     * @values string | number | date
     */
    columnType: String,
    /**
     * @option
     * @state
     * Current sort direction. A click toggles between `asc` / `desc`;
     * setting it (by any means) fires `data-th-sort`. Only one `data-th`
     * per table should carry this at a time — the parent `<data-table>`
     * clears the previously active header when a new one is set.
     * @values asc | desc
     */
    sortBy: String,
  },
})
  .onEvent("click", ({ sortBy }) => ({
    sortBy: sortBy === "asc" ? "desc" : "asc",
  }))
  .onPropSet("sortBy", () => ({
    emit: ["data-th-sort"],
  }));
