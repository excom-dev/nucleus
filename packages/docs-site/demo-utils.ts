import { toJsonSafe } from "@excom-dev/uikit-utils";
/** Demo helpers for docs-site live demos (`quark-sheet[default-module]`). */

/** Write `JSON.stringify(event.detail)` into the nearest / current `output`. */
export const _setOutputFromDetail =
  ({ shouldAppend = false }) =>
  (e: CustomEvent) => {
    const el = e.currentTarget as Element;
    const output = (
      el instanceof HTMLOutputElement ? el : el.querySelector("output")
    ) as HTMLOutputElement | null;
    if (!output) return;
    const line = JSON.stringify(toJsonSafe(e.detail ?? {}), null, 2);
    if (shouldAppend) {
      output.textContent += "\n" + line;
    } else {
      output.textContent = line;
    }
  };

export const setOutputFromDetail = _setOutputFromDetail({
  shouldAppend: false,
});
export const appendOutputFromDetail = _setOutputFromDetail({
  shouldAppend: true,
});

/**
 * Write `JSON.stringify(event.target.data)` into the nearest / current
 * `output`. Nucleus elements with a `data` prop dispatch the
 * framework-level `nucleus-provision` event whenever it's set, so this
 * works for any `provider-*` element without a bespoke event name.
 */
export const setOutputFromElementData = (e: Event) => {
  const scope = e.currentTarget as Element;
  const output = (
    scope instanceof HTMLOutputElement ? scope : scope.querySelector("output")
  ) as HTMLOutputElement | null;
  const source = e.target as unknown as { data?: unknown } | null;
  if (!output || !source) return;
  output.textContent = JSON.stringify(source.data ?? null, null, 2);
};

/** Noop stand-in for a real Safari polyfill loader (`detect-browser` demo). */
export const loadPolyfills = (browserInfo) => {
  console.log("<detect-browser> polyfill demo data:", browserInfo);
  // load polyfills here
  return "polyfills loaded";
};

/** `localStorage` key seeded by the `provider-localstorage` demo. */
export const DEMO_LOCALSTORAGE_KEY = "demo-provider-localstorage";

/**
 * Writes a fresh payload into `localStorage`, then forces the nearest
 * `<provider-localstorage>` to re-read it. `provider-localstorage` only
 * re-reads when `key-name` actually changes, so it's toggled off and
 * back on around the write.
 */
export const seedDemoLocalStorage = (e: Event) => {
  const scope = e.currentTarget as Element;
  const el = scope.querySelector("provider-localstorage") as
    | (Element & { keyName: string })
    | null;
  if (!el) return;
  localStorage.setItem(
    DEMO_LOCALSTORAGE_KEY,
    JSON.stringify({ seededAt: new Date().toLocaleTimeString() })
  );
  el.keyName = "";
  el.keyName = DEMO_LOCALSTORAGE_KEY;
};
