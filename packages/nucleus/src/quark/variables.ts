import hashObject from "object-hash";
import { getChildren, isPrimitive, resolveTemplateContent } from "../common";
import { getQuarkInternal, TQuarkElement } from "./quark-internal";
import type Rule from "./rule";
import type { ExpressionResult, QuarkOptions } from "./types";
import { QuarkLogger } from "./utils";

const pathval = (obj: any, path: string) => {
  return path.split(".").reduce((acc, key) => acc?.[key], obj);
};

const buildNewChild = (templateHtml, index, obj, newHash = hashObject(obj)) => {
  const newChild = templateHtml.cloneNode(true) as HTMLElement as TQuarkElement;
  const elementInternal = getQuarkInternal(newChild);
  elementInternal.setLoopIndex(index);
  elementInternal.setLoopItem(obj);
  elementInternal.setLoopHash(newHash);
  return newChild;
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
    find: () => (arr: Record<string, any>[], pv: string, value: any) =>
      arr.find((a) => pathval(a, pv) === value),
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
      async (result): Promise<ExpressionResult> => {
        // TODO fix template ref functionality
        const templateRef = null;
        const templateHtml = await resolveTemplateContent(
          templateRef || ":scope > template",
          templateRef ? undefined : element
          // template needs cloning, otherwise it will be removed from the DOM
        );
        if (Array.isArray(result)) {
          element.setAttribute("q-loop", "");
          const existingChildren = getChildren(element).otherChildren;
          if (result.length) {
            QuarkLogger.info({
              method: "iterate",
              runId: options.runId,
              result: [[result]],
              options,
            });
            const newElements: Node[] = [];
            const returnChildren = result.map((obj, index) => {
              const existingChild = existingChildren[index];
              const existingInternal = getQuarkInternal(
                existingChild as HTMLElement
              );
              const newHash = hashObject(obj);
              const createNewChild = () =>
                buildNewChild(templateHtml, index, obj, newHash);
              if (existingChild) {
                if (newHash !== existingInternal.getLoopHash()) {
                  const newChild = createNewChild();
                  newElements.push(newChild);
                  return newChild;
                } else {
                  return existingChild;
                }
                // else do nothing, since object is the same
              } else {
                const newChild = createNewChild();
                newElements.push(newChild);
                return newChild;
              }
            });
            return {
              type: "nodes",
              value: returnChildren as Node[],
              after: () => {
                if (result.length === newElements.length) {
                  // if all items changed, emit render event on parent
                  element.dispatchEvent(
                    new CustomEvent("element-rendered-children", {
                      bubbles: true,
                    })
                  );
                } else {
                  // else if not all items changed, emit render event on each changed item
                  newElements.forEach((el) => {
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
