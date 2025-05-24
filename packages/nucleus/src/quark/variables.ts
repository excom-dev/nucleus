import type { QuarkOptions } from "./types";
import type Rule from "./rule";
import { getQuarkInternal } from "./quark-internal";

const pathval = (obj: any, path: string) => {
  return path.split(".").reduce((acc, key) => acc?.[key], obj);
};

// recursively traverse parent rules for variable
// if no variableName is provided, return all variables of all parents
const traverseParentRulesForVariable = (
  element: HTMLElement,
  rule: Rule,
  variableName: string
): any => {
  if (!rule) return {};
  if (variableName) {
    const foundVariable = rule.variables.find(
      ({ key }) => key === variableName
    );
    if (foundVariable) {
      return foundVariable.cbHack?.(element);
    }
    if (rule.parent) {
      return traverseParentRulesForVariable(element, rule.parent, variableName);
    }
  }
  console.error(`Variable ${variableName} not found`);
};

export const resolveVariable = ({
  element,
  variable,
  options,
}: {
  element: HTMLElement;
  variable: string | string[];
  options: QuarkOptions;
}) => {
  const hostInternal = getQuarkInternal(options.rule?.quarkInstance.host);
  const { dfault, ...others } = hostInternal.getModules(
    options.rule?.quarkInstance.hash
  );
  const customVars = {
    ...dfault,
    ...others,
  };
  const VARS = {
    none: () => null,
    find: () => (arr: Record<string, any>[], pv: string, value: any) =>
      arr.find((a) => pathval(a, pv) === value),
    item: () => {
      const itemEl = element.closest("[q-loop] > *");
      if (itemEl) {
        return getQuarkInternal(itemEl as HTMLElement).getLoopItem();
      }
    },
    index: () => {
      const itemEl = element.closest("[q-loop] > *");
      if (itemEl) {
        return getQuarkInternal(itemEl as HTMLElement).getLoopIndex();
      }
    },
    preventDefault: () => (e: Event) => e.preventDefault(),
    stopPropagation: () => (e: Event) => e.stopPropagation(),
    dangerousHtml: () => (x: string) => x,
    data: () => (selector: string) => element.closest(selector)?.data,
    // debugging
    log:
      () =>
      (...args) =>
        console.log(...args),
    error:
      () =>
      (...args) =>
        console.error(...args),
    debug:
      () =>
      (...args) => {
        args;
        debugger;
      },
  };
  if (typeof variable === "string") {
    if (variable in customVars) {
      return customVars[variable];
    } else if (variable in VARS) {
      return VARS[variable]();
    } else if (options.rule) {
      return traverseParentRulesForVariable(element, options.rule, variable);
    }
  } else if (Array.isArray(variable)) {
    // return entire scope
    const result = Object.assign.apply({}, [
      Object.keys(VARS).reduce((acc, fn) => {
        acc[fn] = VARS[fn]();
        return acc;
      }, {}),
      customVars,
      variable.reduce((acc, v) => {
        acc[v] = traverseParentRulesForVariable(element, options.rule, v);
        return acc;
      }, {}),
    ]);
    return result;
  } else {
    throw new Error("Quark: Invalid variable type");
  }
};
