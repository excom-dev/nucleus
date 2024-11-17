export * from "./wrap-fetch-element";
export * from "./wrap-template-element";
export * from "./transition";

export const isPrimitive = (value: unknown): boolean =>
  // @ts-ignore
  ["string", "number", "boolean", "tokens"].includes(value);

export const dashToCamel = (str: string): string =>
  str.replace(/-([a-z])/g, (g) => g[1].toUpperCase());

export const camelToDash = (str: string): string =>
  str.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase();

const TEMPLATES: { [templateRef: string]: Promise<HTMLElement> } = {};
const RESOURCES: { [resourceId: string]: Promise<string> } = {};

const fetchResource = async (url: string) => {
  const res = await fetch(url);
  const text = await res.text();
  return text;
};

export const resolveResource = async (resourceId: string) => {
  if (/^\/|^\.\/|^\.\.\/|^http/g.test(resourceId)) {
    if (!RESOURCES[resourceId]) {
      RESOURCES[resourceId] = fetchResource(resourceId);
    }
    return RESOURCES[resourceId];
  } else {
    return document.querySelector(resourceId)?.textContent ?? "";
  }
};

const fetchTemplate = async (templateRef: string) => {
  const html = await fetchResource(templateRef);
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");
  return doc.body;
};

export const resolveTemplate = async (templateRef: string) => {
  if (/^\/|^\.\/|^\.\.\/|^http/g.test(templateRef)) {
    if (!TEMPLATES[templateRef]) {
      TEMPLATES[templateRef] = fetchTemplate(templateRef);
    }
    return TEMPLATES[templateRef];
  } else {
    return (
      (document.querySelector(templateRef) as HTMLTemplateElement)?.content ??
      ""
    );
  }
};

export const headersToEntries = (headers: Headers) => {
  const entries: [string, string][] = [];
  headers.forEach((value, key) => {
    entries.push([key, value]);
  });
  return entries;
};

export const LOG_LEVEL = import.meta.env.VITE_LOG_LEVEL;
export const LOGGER = {
  info: (...args) => {
    if (LOG_LEVEL >= 4) console.log("NUCLEUS INFO: ", ...args);
  },
  debug: (...args) => {
    if (LOG_LEVEL >= 3) console.log("NUCLEUS DEBUG: ", ...args);
  },
  warn: (...args) => {
    if (LOG_LEVEL >= 2) console.warn("NUCLEUS WARNING: ", ...args);
  },
  error: (...args) => {
    if (LOG_LEVEL >= 1) console.error("NUCLEUS ERROR: ", ...args);
  },
};

export const isPojo = (obj: unknown): boolean => {
  const type = typeof obj;
  return !!obj && type === "object" && obj.constructor?.name === "Object";
};

export const deepMerge = <T1 extends object, T2 extends object> (target: T1, source: T2): T1 & T2 => {
  const output = Object.assign({}, target);
  Object.keys(source).forEach((key) => {
    if (isPojo(source[key]) && key in target) {
      output[key] = deepMerge(target[key], source[key]);
    } else {
      output[key] = source[key];
    }
  });
  return output as T1 & T2;
}
