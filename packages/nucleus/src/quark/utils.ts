import type {
  QuarkHtmlElement
} from "./types";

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

export const addDollarSignToVariables = (obj: Record<string, any>) =>
  Object.entries(obj).reduce((acc, [key, value]) => {
    acc[`$${key}`] = value;
    return acc;
  }, {} as Record<string, any>);

export const getQuarkHost = (el: Element | null): HTMLElement =>
  ((["HTML", "HEAD", "BODY"].includes((el as QuarkHtmlElement)?.tagName)
    ? document.body
    : el) ?? document.body) as HTMLElement;

export const getQuarkPlainText = (sheet: string) => {
  const plain = minifyQuark(sheet ?? "");
  return {
    plain,
    hash: stringToHash(plain),
  };
}

function stripComments(scssString: string): string {
  return scssString.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, "");
}

export function minifyQuark(scssString: string): string {
  return stripComments(scssString).replace(/\s+|\n/g, " ");
}