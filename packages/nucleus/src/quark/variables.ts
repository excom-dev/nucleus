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
  variable: string;
  options: QuarkOptions;
}) =>
  ({
    host,
    item: (element.closest("[quark-data-hash] > *") as QuarkHtmlElement)?.__quark_item,
    index: (element.closest("[quark-data-hash] > *") as QuarkHtmlElement)?.__quark_index,
    log: (e: Event) => LOGGER.info("QUARK_LOG:", e),
    error: (e: Event) => LOGGER.error("QUARK_ERROR:", e),
    preventDefault: (e: Event) => e.preventDefault(),
    stopPropagation: (e: Event) => e.stopPropagation(),
    // debug: (e) => {debugger;},
    ...(options.variables ?? {}),
  }[variable]);
