import { buildContent, selectRef, selectTemplate } from "./dom";
import { pathJoin } from "./utils";

const TEMPLATES: { [templateRef: string]: Promise<DocumentFragment> } = {};
const RESOURCES: { [resourceId: string]: Promise<string> } = {};

export const fetchResource = async (url: string, reqInit: RequestInit = {}) => {
  const res = await superFetch(url, reqInit);
  const text = await res.text();
  return text;
};
export const resolveResource = (
  resourceId: string,
  reqInit: RequestInit = {}
) => {
  if (/^\/|^\.\/|^\.\.\/|^http/g.test(resourceId)) {
    if (!RESOURCES[resourceId]) {
      RESOURCES[resourceId] = fetchResource(resourceId, reqInit);
      RESOURCES[resourceId].catch(() => {
        delete RESOURCES[resourceId];
      });
    }
    return RESOURCES[resourceId];
  } else {
    return selectRef(document, resourceId)?.textContent ?? "";
  }
};

export const fetchTemplate = async (
  templateRef: string,
  reqInit: RequestInit = {}
) => {
  const html = await fetchResource(templateRef, reqInit);
  const template = document.createElement("template");
  template.innerHTML = html;
  const content = template.content;
  return content;
};

export const resolveTemplateContent = async (
  templateRef: string,
  scope: Node | Document = document,
  options?: {
    skipCloning?: boolean;
    bypassCache?: boolean;
    reqInit: RequestInit;
  }
) => {
  let templateContent: DocumentFragment | null;
  if (/^\/|^\.\/|^\.\.\/|^http/g.test(templateRef)) {
    // if templateRef is a URL
    if (!options?.bypassCache) {
      if (!TEMPLATES[templateRef]) {
        // cache promise
        TEMPLATES[templateRef] = fetchTemplate(templateRef, options?.reqInit);
      }
      templateContent = await TEMPLATES[templateRef];
    } else {
      templateContent = await fetchTemplate(templateRef, options?.reqInit);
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

export interface CancellablePromise<V> extends Promise<V> {
  cancel: () => boolean;
  isCancelled: boolean;
}
export interface AbortableFetchPromise<V> extends Promise<V> {
  abort: () => boolean;
  isAborted: boolean;
}
export function superFetch(
  url: string,
  { signal, ...reqInit }: RequestInit = {}
) {
  const abortController = new AbortController();
  const _resPromise = fetch(url, {
    signal: signal || abortController.signal,
    ...reqInit,
  });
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

export const resolveModuleReference = async (ref: string) =>
  await import(pathJoin([window.location.origin, ref]));

export const resolveSrcReference = async (
  ref: string,
  reqInit: RequestInit = {}
) => await (await superFetch(ref, reqInit)).text();
