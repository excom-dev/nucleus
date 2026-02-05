import { pathJoin } from "./common";
import { buildContent, selectOne } from "./dom";

const TEMPLATES: { [templateRef: string]: Promise<DocumentFragment> } = {};

export const fetchTemplate = async (
  templateRef: string,
  options: { reqInit?: RequestInit } = {}
) => {
  const html = await fetch(templateRef, options?.reqInit || {}).then((res) =>
    res.text()
  );
  const template = document.createElement("template");
  template.innerHTML = html;
  const content = template.content;
  return content;
};

export const resolveTemplateContent = async (
  templateRef: string,
  options?: {
    scope?: Element;
    skipCloning?: boolean;
    bypassCache?: boolean;
    reqInit?: RequestInit;
  }
) => {
  let templateContent: DocumentFragment | null;
  if (/^\/|^\.\/|^\.\.\/|^http/g.test(templateRef)) {
    // if templateRef is a URL
    if (!options?.bypassCache) {
      if (!TEMPLATES[templateRef]) {
        // cache promise
        TEMPLATES[templateRef] = fetchTemplate(templateRef, {
          reqInit: options?.reqInit,
        });
      }
      templateContent = await TEMPLATES[templateRef];
    } else {
      templateContent = await fetchTemplate(templateRef, {
        reqInit: options?.reqInit,
      });
    }
  } else {
    // else select from DOM
    const scope = (options?.scope || document) as Element;
    if (!scope.querySelector) {
      throw new Error(
        "resolveTemplateContent requires a scope with querySelector"
      );
    }
    templateContent =
      (
        selectOne(templateRef, {
          scope,
        }) as HTMLTemplateElement
      )?.content ?? null;
  }
  if (!templateContent) {
    throw new Error(`Template not found: ${templateRef}`);
  }
  return buildContent(templateContent, {
    skipCloning: options?.skipCloning,
  });
};

export const resolveModuleReference = async (ref: string) =>
  await import(/* @vite-ignore */ pathJoin([window.location.origin, ref]));

const PLAIN_TEXTS: { [url: string]: Promise<string> } = {};
export const fetchPlainText = async (
  url: string,
  options?: { reqInit?: RequestInit }
) => {
  if (!PLAIN_TEXTS[url]) {
    PLAIN_TEXTS[url] = fetch(url, options?.reqInit || {}).then((res) =>
      res.text()
    );
  }
  return PLAIN_TEXTS[url];
};
