import hashObject from "object-hash";
import {
  getChildren,
  isPojo,
  isPrimitive,
  resolveTemplateContent,
} from "../common";
import { getQuarkInternal, TQuarkElement } from "./quark-internal";
import type Rule from "./rule";
import type { ExpressionResult, QuarkOptions } from "./types";
import { QuarkLogger } from "./utils";

const pathval = (obj: any, path: string) => {
  return path.split(".").reduce((acc, key) => acc?.[key], obj);
};

const setLoopData = (el, index, obj, newHash = hashObject(obj)) => {
  const elementInternal = getQuarkInternal(el);
  elementInternal.setLoopIndex(index);
  elementInternal.setLoopItem(obj);
  elementInternal.setLoopHash(newHash);
  return el;
};

// recursively traverse parent rules for variable
// if no variableName is provided, return all variables of all parents
const traverseParentRulesForVariable = (
  element: HTMLElement,
  rule: Rule | undefined,
  variableName: string
): any => {
  if (!rule) return {};
  if (variableName) {
    const foundVariable = rule.variables.find(
      ({ key }) => key === variableName
    );
    if (foundVariable) {
      // @ts-ignore
      return foundVariable.cbHack?.(element);
    }
    if (rule.parent) {
      return traverseParentRulesForVariable(element, rule.parent, variableName);
    }
  }
  QuarkLogger.error({
    method: "traverseParentRulesForVariable",
    message: `Variable ${variableName} not found`,
  });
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
    find: () => (arr?: Record<string, any>[], pv?: string, value?: any) =>
      arr?.find((a) => pathval(a, pv || "") === value),
    reverse: () => (arr: any[]) => arr?.slice().reverse(),
    item: (): unknown | undefined | null => {
      const itemEl = element.closest("[q-loop] > *");
      if (itemEl) {
        return getQuarkInternal(itemEl as HTMLElement).getLoopItem();
      }
    },
    index: (): number | undefined => {
      const itemEl = element.closest("[q-loop] > *");
      if (itemEl) {
        return getQuarkInternal(itemEl as HTMLElement).getLoopIndex();
      }
    },
    preventDefault:
      () =>
      (e: Event): void =>
        e.preventDefault(),
    stopPropagation:
      () =>
      (e: Event): void =>
        e.stopPropagation(),
    data:
      () =>
      (selector: string): unknown | undefined | null =>
        // @ts-ignore
        element.closest(selector)?.data,
    attr:
      () =>
      (attrName: string): string | null =>
        element?.getAttribute(attrName),
    ternary:
      () =>
      (condition: boolean, trueValue: any, falseValue?: any): any =>
        condition ? trueValue : (falseValue ?? null),
    // debugging
    log:
      () =>
      <A>(...args: A[]): A[] => {
        console.log("Quark log() -> ", ...args);
        return args;
      },
    debug:
      () =>
      <A>(...args: A[]): A[] => {
        args;
        debugger;
        return args;
      },
    dangerousHtml:
      () =>
      (result: string): ExpressionResult => {
        if (isPrimitive(typeof result)) {
          return {
            type: "html",
            value: result as string,
            after: () => {
              if (result.length) {
                element.dispatchEvent(
                  new CustomEvent("element-rendered-children", {
                    bubbles: true,
                  })
                );
              }
            },
          };
        }
      },
    iterate:
      () =>
      async (result, templateRef, hashPropertyKey): Promise<ExpressionResult> => {
        const templateHtml = await resolveTemplateContent(
          templateRef || ":scope > template",
          templateRef ? undefined : element
          // template needs cloning, otherwise it will be removed from the DOM
        );
        const isArray = Array.isArray(result);
        const isObject = !isArray && isPojo(result);
        if (isArray || isObject) {
          element.setAttribute("q-loop", "");
          const existingChildren = getChildren(element).otherChildren;
          const entriesResult = isArray
            ? result.map((item, index) => [index, item])
            : Object.entries(result);
          if (entriesResult.length) {
            QuarkLogger.info({
              method: "iterate",
              runId: options.runId,
              result: [[entriesResult]],
              options,
            });
            const changedElements: Node[] = [];
            const returnChildren = entriesResult.map(([index, obj]) => {
              const newHash = hashPropertyKey ? obj[hashPropertyKey] : hashObject(obj);
              const createNewChild = () =>
                setLoopData(templateHtml.cloneNode(true), index, obj, newHash);
              const existingChild = existingChildren.find((el) => {
                // TODO account for scenario where data matches multiple elements
                const existingInternal = getQuarkInternal(el as HTMLElement);
                return newHash === existingInternal.getLoopHash();
              });
              if (existingChild) {
                if (
                  index !==
                  getQuarkInternal(existingChild as HTMLElement).getLoopIndex()
                ) {
                  // if data matches existing element, but was re-ordered, update index
                  changedElements.push(existingChild);
                  return setLoopData(existingChild, index, obj, newHash);
                } else {
                  // if data matches existing element, preserve element
                  // TODO FIX THIS. SHOULD NOT NEED TO EMIT RENDER EVENT IF NO CHANGE
                  changedElements.push(existingChild);
                  return existingChild;
                }
              } else {
                const newChild = createNewChild();
                changedElements.push(newChild);
                // if data does not match existing element, create new element
                return newChild;
              }
            });
            return {
              type: "nodes",
              value: returnChildren as Node[],
              after: () => {
                if (entriesResult.length === changedElements.length) {
                  // if all items changed, emit render event on parent
                  element.dispatchEvent(
                    new CustomEvent("element-rendered-children", {
                      bubbles: true,
                    })
                  );
                } else {
                  // else if not all items changed, emit render event on each changed item
                  changedElements.forEach((el) => {
                    el.dispatchEvent(
                      new CustomEvent("element-rendered-self", {
                        bubbles: true,
                      })
                    );
                  });
                }
              },
            };
          } else {
            // remove all children except template
            return {
              type: "nodes",
              value: [],
            };
          }
        }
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
