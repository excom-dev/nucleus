/** Demo helpers for docs-site live demos (`quark-sheet[default-module]`). */

/** Write `JSON.stringify(event.detail)` into the nearest / current `output`. */
export const setOutputFromDetail = (e: CustomEvent) => {
  const el = e.currentTarget as Element;
  const output = (
    el instanceof HTMLOutputElement ? el : el.querySelector("output")
  ) as HTMLOutputElement | null;
  if (!output) return;
  output.textContent = JSON.stringify(e.detail ?? {});
};

/** Mirror an input's value onto a sibling `<data-table filter-value>`. */
export const setDataTableFilterValue = (e: Event) => {
  const input = e.currentTarget as HTMLInputElement;
  const table = input.parentElement?.querySelector(
    "data-table"
  ) as HTMLElement | null;
  if (!table) return;
  if (input.value) table.setAttribute("filter-value", input.value);
  else table.removeAttribute("filter-value");
};
