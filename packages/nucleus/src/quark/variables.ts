import type { QuarkHtmlElement, QuarkOptions } from "./types";
import { LOGGER } from "../common";

export const resolveVariable = ({
  host,
  element,
  variable,
  options,
}: {
  host: HTMLElement;
  element: HTMLElement;
  variable: string | null;
  options: QuarkOptions;
}) => {
  const customVars = (options.variables ?? {});
  const VARS = {
    host: () => host,
    find: () => (arr: Record<string, any>[], field: string, value: any) => arr.find(a => a?.[field] === value),
    item: () =>
      (element.closest("[quark-data-hash] > *") as QuarkHtmlElement)
        ?.__quark_item,
    index: () =>
      (element.closest("[quark-data-hash] > *") as QuarkHtmlElement)
        ?.__quark_index,
    log: () => (...args) => console.log(...args),
    error: () => (...args) => console.error(...args),
    preventDefault: () => (e: Event) => e.preventDefault(),
    stopPropagation: () => (e: Event) => e.stopPropagation(),
    dangerousHtml: () => (x: string) => x,
    data: () => (selector: string) => element.closest(selector)?.data,
    // debug: (e) => {debugger;},
  }
  if (variable !== null) {
    if (variable in customVars) {
      return customVars[variable];
    } else {
      return VARS[variable]();
    }
  } else {
    // return entire scope
    return {
      ...Object.keys(VARS).reduce((acc, fn) => {
        acc[fn] = VARS[fn]();
        return acc;
      }, {}),
      ...customVars
    }
  }
};
