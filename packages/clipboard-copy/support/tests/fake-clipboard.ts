import { vi } from "@excom/nucleus-test";

/** Fake `navigator.clipboard`; `reject` makes `writeText` fail. */
export const stubClipboard = (reject?: unknown) => {
  const writeText = vi.fn(async (_text: string) => {
    if (reject) throw reject;
  });
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText },
    configurable: true,
  });
  return writeText;
};

/** Drop the own-property fake (or the API itself, as on an insecure page). */
export const resetClipboard = () => {
  delete (navigator as { clipboard?: unknown }).clipboard;
};

/** `navigator.clipboard` absent, as on an insecure page. */
export const removeClipboard = () => {
  Object.defineProperty(navigator, "clipboard", {
    value: undefined,
    configurable: true,
  });
};
