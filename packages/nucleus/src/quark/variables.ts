import type { QuarkHtmlElement, QuarkOptions } from "./types";
import { LOGGER } from "../common";
import type { Rule } from "./quark"

// recursively traverse parent rules for variable
// if no variableName is provided, return all variables of all parents
const traverseParentRulesForVariable = (
  rule: Rule,
  variableName?: string
): any => {
  if (!rule) return {};
  if (variableName) {
    if (rule.variableDefinitions[variableName]) {
      return rule.variableDefinitions[variableName];
    }
    if (rule.parent) {
      return traverseParentRulesForVariable(rule.parent, variableName);
    }
  } else {
    let vars = {};
    if (rule.parent) {
      vars = traverseParentRulesForVariable(rule.parent);
    }
    return {
      ...vars,
      ...rule.variableDefinitions
    };
  }
  console.error(`Variable ${variableName} not found`);
}

export const resolveVariable = ({
  element,
  variable,
  options,
}: {
  element: HTMLElement;
  variable: string | null;
  options: QuarkOptions;
}) => {
  const customVars = (options.variables ?? {});
  const VARS = {
    none: () => null,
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
    } else if (variable in VARS) {
      return VARS[variable]();
    } else if (options.rule) {
      return traverseParentRulesForVariable(options.rule, variable);
    }
  } else {
    // return entire scope
    return {
      ...Object.keys(VARS).reduce((acc, fn) => {
        acc[fn] = VARS[fn]();
        return acc;
      }, {}),
      ...customVars,
      ...traverseParentRulesForVariable(options.rule)
    }
  }
};
