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
