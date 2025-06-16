export * from "./wrap-fetch-element";

export const isNullish = (value: unknown): boolean =>
  [null, undefined].includes(value as any);

export const isPrimitive = (value: unknown): boolean =>
  // @ts-ignore
  ["string", "number", "boolean", "tokens"].includes(value);

export const dashToCamel = (str: string): string =>
  str.replace(/-([a-z])/g, (g) => g[1].toUpperCase());

export const camelToDash = (str: string): string =>
  str.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase();

export const toArray = <T>(val: T) =>
  (Array.isArray(val) ? val : [val]) as T extends Array<any> ? T : T[];

const TEMPLATES: { [templateRef: string]: Promise<DocumentFragment> } = {};
const RESOURCES: { [resourceId: string]: Promise<string> } = {};

export const getChildren = (element: Element) => {
  const templateChild =
    element.children?.[0] instanceof HTMLTemplateElement
      ? element.children?.[0]
      : null;
  const otherChildren = templateChild
    ? [...element.children].slice(1)
    : [...element.children];
  return {
    templateChild,
    otherChildren,
  };
};

// replaces all children of the element with the new children
// if none are provided, it will remove all children
// if a <template> is the first existing child, it will not
// be removed or replaced
// TODO optimize this function. Very heavy.
export const replaceNonTemplateChildren = (
  element: Element,
  newChildren: Node[] = []
) => {
  let didChangeChildren = false;
  if (newChildren.length > 0) {
    newChildren.forEach((newChild, index) => {
      // have to call getChildren every iteration since the order is
      // being actively rearranged
      const { otherChildren } = getChildren(element);
      const oldChild = otherChildren[index];
      if (oldChild) {
        if (oldChild !== newChild) {
          if (
            newChild.parentElement === element &&
            newChild instanceof HTMLElement
          ) {
            newChild.replaceWith(document.createElement("div"));
          }
          oldChild.replaceWith(newChild);
          didChangeChildren = true;
        }
        // if new child is same as old child, do nothing
      } else {
        element.appendChild(newChild);
        didChangeChildren = true;
      }
    });
    const { otherChildren } = getChildren(element);
    if (newChildren.length < otherChildren.length) {
      // remove remaining old children
      otherChildren.slice(newChildren.length).forEach((oldChild) => {
        oldChild.remove();
        didChangeChildren = true;
      });
    }
  } else {
    // if no new children, remove all existing children
    const { otherChildren } = getChildren(element);
    otherChildren.forEach((oldChild) => {
      oldChild.remove();
      didChangeChildren = true;
    });
  }
  return didChangeChildren;
};

const fetchResource = async (url: string) => {
  const res = await superFetch(url);
  const text = await res.text();
  return text;
};

export const selectRef = (
  scope?: Element | Document | null,
  _ref?: string | null
) => {
  if (scope && _ref) {
    const ref = _ref.trim();
    if (ref === ":previous" && !(scope instanceof Document)) {
      // TODO determine better long-term solution here, and remove this non-standard :previous hack.
      // selecting previous elements using standard CSS selectors doesn't appear compatible with either
      // .querySelector or .closest, since these methods limit the selection scope to either up or down,
      // when a standard CSS "previous sibling selector" would need to do both. Example of such a selector:
      // :has(+ :scope)
      return scope.previousElementSibling;
    }
    return (
      ref.includes(":scope") ? scope : (scope.getRootNode() as Document)
    ).querySelector(ref);
  } else {
    throw new Error(
      "selectRef requires a scope and a ref. Scope must be an Element or Document, and ref must be a string."
    );
  }
};
export const selectRef2 = (
  scope?: Element | Document | null,
  _ref?: string
) => {
  if (scope && _ref) {
    const ref = _ref.trim();
    return scope.querySelector(ref);
  } else {
    throw new Error(
      "selectRef requires a scope and a ref. Scope must be an Element or Document, and ref must be a string."
    );
  }
};

export const resolveResource = async (resourceId: string) => {
  if (/^\/|^\.\/|^\.\.\/|^http/g.test(resourceId)) {
    if (!RESOURCES[resourceId]) {
      RESOURCES[resourceId] = fetchResource(resourceId);
      RESOURCES[resourceId].catch(() => {
        delete RESOURCES[resourceId];
      });
    }
    return RESOURCES[resourceId];
  } else {
    return selectRef(document, resourceId)?.textContent ?? "";
  }
};

const wrapContent = (content: Node) => {
  const wrapper = document.createElement("div");
  wrapper.appendChild(content);
  return wrapper;
};

const buildContent = (
  content: DocumentFragment,
  options?: { skipCloning?: boolean }
) => {
  const _content = options?.skipCloning ? content : content.cloneNode(true);
  const numberOfChildren = _content?.children?.length;
  // @ts-ignore
  return numberOfChildren === 1 ? _content.children[0] : wrapContent(_content);
};

const fetchTemplate = async (templateRef: string) => {
  const html = await fetchResource(templateRef);
  const template = document.createElement("template");
  template.innerHTML = html;
  const content = template.content;
  return content;
};

const selectTemplate = (templateRef: string, scope: Element) => {
  return (
    (selectRef(scope, templateRef) as HTMLTemplateElement)?.content ?? null
  );
};

export const resolveTemplateContent = async (
  templateRef: string,
  scope: Node | Document = document,
  options?: { skipCloning?: boolean; bypassCache?: boolean }
) => {
  let templateContent: DocumentFragment | null;
  if (/^\/|^\.\/|^\.\.\/|^http/g.test(templateRef)) {
    // if templateRef is a URL
    if (!options?.bypassCache) {
      if (!TEMPLATES[templateRef]) {
        // cache promise
        TEMPLATES[templateRef] = fetchTemplate(templateRef);
      }
      templateContent = await TEMPLATES[templateRef];
    } else {
      templateContent = await fetchTemplate(templateRef);
    }
  } else {
    // else select from DOM
    const _scope = scope as Element;
    if (!_scope.querySelector) {
      throw new Error(
        "resolveTemplateContent requires a scope with querySelector"
      );
    }
    templateContent = selectTemplate(templateRef, _scope);
  }
  if (!templateContent) {
    throw new Error(`Template not found: ${templateRef}`);
  }
  return buildContent(templateContent, options);
};

export const headersToEntries = (headers: Headers) => {
  const entries: [string, string][] = [];
  headers.forEach((value, key) => {
    entries.push([key, value]);
  });
  return entries;
};

export type LogManagerOpts = {
  namespace: string;
  level?: number;
  formatArgs?: (args: any[]) => any[];
};
export class LogManager {
  namespace: string;
  level: number;
  formatArgs: (args: any[]) => any[];
  constructor(opts: LogManagerOpts) {
    this.namespace = opts.namespace;
    this.level = opts.level ?? Number(import.meta.env.VITE_LOG_LEVEL);
    this.formatArgs = opts.formatArgs || ((args) => args);
  }
  info(...args) {
    if (this.level >= 4)
      console.log(
        ...this.formatArgs([`${this.namespace} info: `, ...args])
      );
  }
  debug(...args) {
    if (this.level >= 3)
      console.log(
        ...this.formatArgs([`${this.namespace} debug: `, ...args])
      );
  }
  warn(...args) {
    if (this.level >= 2)
      console.warn(
        ...this.formatArgs([`${this.namespace} warn: `, ...args])
      );
  }
  error(...args) {
    if (this.level >= 1)
      console.error(
        ...this.formatArgs([`${this.namespace} error: `, ...args])
      );
  }
}
export const CommonLogger = new LogManager({ namespace: "CommonLogger" });

export const isPojo = (obj: unknown): boolean =>
  !!obj && typeof obj === "object" && obj?.constructor?.name === "Object";

export const deepMerge = <T1 extends object, T2 extends object>(
  target: T1,
  source: T2
): T1 & T2 => {
  const output = Object.assign({}, target);
  Object.keys(source).forEach((key) => {
    if (isPojo(source[key]) && key in target) {
      output[key] = deepMerge(target[key], source[key]);
    } else {
      output[key] = source[key];
    }
  });
  return output as T1 & T2;
};

export const pathJoin = (parts: string[], sep?: string) => {
  const separator = sep || "/";
  parts = parts.map((part, index) => {
    if (index) {
      part = part.replace(new RegExp("^" + separator), "");
    }
    if (index !== parts.length - 1) {
      part = part.replace(new RegExp(separator + "$"), "");
    }
    return part;
  });
  return parts.join(separator);
};

export const resolveModuleReference = async (ref: string) =>
  await import(pathJoin([window.location.origin, ref]));

export const resolveSrcReference = async (ref: string) =>
  await (await superFetch(ref)).text();

let injectedStyles = false;

export const incrementNumberOfPaints = (
  element: HTMLElement,
  namespace = "q"
) => {
  const numPaints =
    parseInt(
      element.style.getPropertyValue(`--${namespace}-num-paints`) || "0"
    ) + 1;
  element.style.setProperty(`--${namespace}-num-paints`, numPaints + "");
  trackMaxPaints(document.body, numPaints, namespace);
  trackMinPaints(document.body, numPaints, namespace);
  if (!injectedStyles) {
    document.head.insertAdjacentHTML(
      "beforeend",
      `<style>
        *[style*="--q-num-paints"] {
          --q-hue: calc((1 - ((var(--q-num-paints) - 1) / (var(--q-max-paints) - 1))) * 240);
          --q-color: hsl(var(--q-hue), 100%, 50%);
          display: block;
          /* apply filter */
          /* inset blurred box shadow */
          /* box-shadow: inset 0 0 0 3px hsl(var(--hue), 100%, 50%) !important; */
          background: linear-gradient(transparent 0%, var(--q-color) 3px, var(--q-color) calc(98% - 3px), transparent 100%) !important;
          /* outline: 3px solid hsl(var(--hue), 100%, 50%) !important; */
          &:not(:empty) {
            min-height: -webkit-fill-available;
          }
          &:empty {
            padding: 10px;
          }
        }
        *:not([style*="--q-num-paints"]) {
          background-color: transparent !important;
          /* outline: 3px solid hsl(var(--hue), 100%, 50%) !important; */
        }
      </style>`
    );
    injectedStyles = true;
  }
};

export const trackMaxPaints = (
  element: HTMLElement,
  possibleMax: number,
  namespace = "q"
) => {
  const existingMax = parseInt(
    element.style.getPropertyValue(`--${namespace}-max-paints`) || "1"
  );
  if (existingMax < possibleMax) {
    element.style.setProperty(`--${namespace}-max-paints`, possibleMax + "");
  }
};

export const trackMinPaints = (
  element: HTMLElement,
  possibleMin: number,
  namespace = "q"
) => {
  const existingMin = parseInt(
    element.style.getPropertyValue(`--${namespace}-min-paints`) || "0"
  );
  if (existingMin > possibleMin) {
    element.style.setProperty(`--${namespace}-min-paints`, possibleMin + "");
  }
};

export const appendToAttribute = (
  element: HTMLElement,
  attribute: string,
  value: string
) => {
  const existing = element.getAttribute(attribute);
  element.setAttribute(attribute, existing ? `${existing} ${value}` : value);
};

export const tc = (t: () => any): any => {
  try {
    return t();
  } catch (_) {
    return;
  }
};

export const createElement = (
  tagName,
  props = {},
  children: HTMLElement[] = []
) => {
  const element = document.createElement(tagName);
  Object.entries(props).forEach(([key, value]) => {
    if (key === "attributes") {
      Object.entries(value || {}).forEach(([attrName, attrValue]) => {
        element.setAttribute(attrName, attrValue);
      });
    } else {
      element[key] = value;
    }
  });
  children.forEach((child) => {
    if (typeof child === "string") {
      element.appendChild(document.createTextNode(child));
    } else {
      element.appendChild(child);
    }
  });
  return element;
};

type Obj = Record<string, any>;
const bulkConvertVal = (val: unknown) => {
  return Array.isArray(val)
    ? val.length + ""
    : val === true
    ? ""
    : val === false
    ? null
    : isNullish(val)
    ? null
    : val + "";
};

const bulkBuildAttrs = (
  result: Obj,
  key: string,
  value: Obj,
  { prefix, lowerCase }: { prefix?: string; lowerCase?: boolean }
): void => {
  const method = lowerCase ? "toLowerCase" : "toString";
  if (value?.constructor === Object) {
    Object.entries(value).forEach(([k, v]) => {
      result[`${prefix}${key[method]()}-${k}`] = bulkConvertVal(v);
    });
  } else {
    result[`${prefix}${key[method]()}`] = bulkConvertVal(value);
  }
};

export const objToAttrs = (
  obj: Obj,
  options: {
    lowerCase?: boolean;
    prefix?: string;
  } = { lowerCase: true, prefix: "" }
): Obj => {
  const props = {};
  Object.entries(obj).forEach(([key, val]) => {
    bulkBuildAttrs(props, key, val, options);
  });
  return props;
};

export const wait = (ms: number = 0) =>
  new Promise((resolve) => {
    setTimeout(() => {
      resolve(true);
    }, ms);
  });

export interface CancellablePromise<V> extends Promise<V> {
  cancel: () => boolean;
  isCancelled: boolean;
}
export interface AbortableFetchPromise<V> extends Promise<V> {
  abort: () => boolean;
  isAborted: boolean;
}
export function superFetch(url: string, init: RequestInit = {}) {
  const abortController = new AbortController();
  const _resPromise = fetch(url, { ...init, signal: abortController.signal });
  const resPromise = _resPromise as any as AbortableFetchPromise<
    typeof _resPromise
  >;
  // TODO monkeypatching bad
  resPromise.isAborted = false;
  resPromise.abort = () => {
    if (abortController.signal.aborted) {
      return false;
    } else {
      abortController.abort();
      resPromise.isAborted = true;
      return true;
    }
  };
  return resPromise;
}

export function jsonToSearchParams(json) {
  const params = new URLSearchParams();
  Object.entries(json).forEach(([key, value]) => {
    if ([undefined, null].includes(value as undefined)) {
      params.append(key, "");
    } else if (typeof value === "object") {
      // I don't believe this NEEDS to be encoded at this point
      params.append(key, JSON.stringify(value));
    } else {
      params.append(key, String(value));
    }
  });
  return params;
}

export function mergeSearchParams(
  baseParams: URLSearchParams,
  newParams: URLSearchParams
) {
  const merged = new URLSearchParams(baseParams);
  for (const [key, value] of newParams.entries()) {
    if (merged.has(key)) {
      merged.set(key, value);
    } else {
      merged.append(key, value);
    }
  }
  return merged;
}

export function mergeSearchParamsIntoUrl(
  url: string,
  newParams: URLSearchParams
): string {
  const urlObj = new URL(url, window.location.origin);
  const mergedParams = mergeSearchParams(urlObj.searchParams, newParams);
  urlObj.search = mergedParams.toString();
  return urlObj.toString();
}

// e.g. "/users/:id" -> "/users/123"
export const bindAttributesToString = (
  str: string,
  attrNamespace: string,
  attributes: NamedNodeMap,
  options: { preserveMissing?: boolean } = { preserveMissing: false }
) => {
  return str.replace(/:([a-zA-Z_-]+)/g, (_, p1) => {
    const attrName = `${attrNamespace ? attrNamespace + "-" : ""}${camelToDash(
      p1
    )}`;
    return (
      attributes.getNamedItem(attrName)?.value ||
      (options.preserveMissing ? `:${p1}` : "")
    );
  });
};
