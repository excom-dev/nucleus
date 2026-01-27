import { isNumber } from "@excom-dev/uikit-utils";
import { UIKitLogManager } from "@excom-dev/uikit-logger";

export const stringToHash = (str: string, seed: number = 0): string => {
  let h1 = 0xdeadbeef ^ seed,
    h2 = 0x41c6ce57 ^ seed;
  for (let i = 0, ch; i < str.length; i++) {
    ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);

  return 4294967296 * (2097151 & h2) + (h1 >>> 0) + "";
};

export const getQuarkHost = (el: Element | null): HTMLElement =>
  ((["HTML", "HEAD", "BODY"].includes(el?.tagName as string) ? document.body : el) ??
    document.body) as HTMLElement;

export const getQuarkMin = (sheet: string) => {
  return minifyQuark(sheet ?? "");
};

function stripComments(scssString: string): string {
  return scssString.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, "");
}

export function minifyQuark(scssString: string): string {
  return stripComments(scssString).replace(/\s+|\n/g, " ");
}

interface QuarkLog {
  method?: string;
  sheetId?: string;
  runId?: string;
  ruleId?: string;
  options?: Record<string, unknown>;
  [key: string]: unknown;
}
export const QuarkLogger = new UIKitLogManager({
  namespace: "Quark",
  formatArgs: ([
    name,
    { method, sheetId, runId, ruleId, options, ...other },
  ]: QuarkLog[]) => [
    method !== "run" ? "    " : "",
    `${(runId || " ").padEnd(8)}  | `,
    `${(method || "").padEnd(15)}  | `,
    // @ts-ignore
    isNumber(sheetId) ? `sheet: ${sheetId}  | ` : "",
    // @ts-ignore
    isNumber(ruleId) ? `rule: ${ruleId?.toString().padEnd(3)}  | ` : "",
    "options: ",
    [options],
    ...Object.entries(other || {})
      .map(([key, value]) => [`  |  ${key}: `, value])
      .flat(2),
    `  |  (${name})`,
  ],
});

export const deref = <T extends HTMLElement | Node>(
  el: T | WeakRef<T>,
): T | undefined => {
  return el instanceof WeakRef ? el.deref() : el;
};
