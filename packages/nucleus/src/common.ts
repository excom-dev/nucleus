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
    return (
      document.querySelector(resourceId)?.textContent ?? ""
    );
  }
};

const fetchTemplate = async (templateRef: string) => {
  const html = await fetchResource(templateRef);
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");
  return doc.body
}

export const resolveTemplate = async (templateRef: string) => {
  if (/^\/|^\.\/|^\.\.\/|^http/g.test(templateRef)) {
    if (!TEMPLATES[templateRef]) {
      TEMPLATES[templateRef] = fetchTemplate(templateRef);
    }
    return TEMPLATES[templateRef];
  } else {
    return (
      (document.querySelector(templateRef) as HTMLTemplateElement)?.content ?? ""
    );
  }
};