import { getQuarkInternal } from "./quark-internal";
import type { Rule } from "./rule";
import type { ExpressionResult, QuarkOptions } from "./types";
import { QuarkLogger } from "./utils";
import { hashObject } from "@excom-dev/hash-object";
import {
  di,
  getChildren,
  isPojo,
  isPrimitive,
  resolveTemplateContent,
} from "@excom-dev/uikit-utils";

const pathval = (obj: any, path: string) => {
  return path.split(".").reduce((acc, key) => acc?.[key], obj);
};

const setLoopData = (
  el,
  index?: number,
  item?: any,
  hash?: string,
  key?: string
) => {
  const elementInternal = getQuarkInternal(el);
  // Always set index, whether number or string (for dicts)
  if (index !== undefined) elementInternal.setLoopIndex(index);
  if (item !== undefined) elementInternal.setLoopItem(item);
  if (typeof hash === "string") elementInternal.setLoopHash(hash);
  if (key !== undefined) elementInternal.setLoopKey(key);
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
  const elRef = new WeakRef(element);
  const hostInternal = getQuarkInternal(
    options.rule?.quarkInstance.host.deref()
  );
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
    item: (): unknown | undefined | null =>
      di.apply([elRef], (el) => {
        const itemEl = el.closest("[q-loop] > *");
        if (itemEl) {
          return getQuarkInternal(itemEl as HTMLElement).getLoopItem();
        }
      }),
    index: (): number | undefined =>
      di.apply([elRef], (el) => {
        const itemEl = el.closest("[q-loop] > *");
        if (itemEl) {
          return getQuarkInternal(itemEl as HTMLElement).getLoopIndex();
        }
      }),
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
        di.apply(
          [elRef],
          (el) =>
            // in [""] notation to make TS happy
            el.closest(selector)?.["data"]
        ),
    attr:
      () =>
      (attrName: string): string | null | undefined =>
        di.apply([elRef], (el) => {
          if (attrName === "content") {
            return el?.innerHTML;
          } else {
            return el?.getAttribute(attrName);
          }
        }),
    closest:
      () =>
      (selector: string): unknown | undefined | null =>
        di.apply([elRef], (el) => el.closest(selector)),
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
      (result: string): ExpressionResult =>
        di.apply([elRef], (el) => {
          if (isPrimitive(typeof result)) {
            return {
              type: "html",
              value: result as string,
              after: () => {
                if (result.length) {
                  el.dispatchEvent(
                    new CustomEvent("element-rendered-children", {
                      bubbles: true,
                    })
                  );
                }
              },
            };
          }
        }),
    template:
      () =>
      (templateRef: string): Promise<ExpressionResult> | undefined =>
        di.apply([elRef], async (el) => {
          const templateHtml = await resolveTemplateContent(
            templateRef || ":scope > template",
            {
              scope: el,
            }
            // template needs cloning, otherwise it will be removed from the DOM
          );
          const node = document.importNode(templateHtml, true) as Node;
          return {
            type: "nodes" as const,
            value: [node],
            after: di.bind([elRef], (el) => {
              // if all items changed, emit render event on parent
              el.dispatchEvent(
                new CustomEvent("element-rendered-children", {
                  bubbles: true,
                })
              );
            }),
          };
        }),
    iterate:
      () =>
      (
        result,
        templateRef,
        keyProperty
      ): Promise<ExpressionResult> | undefined =>
        di.apply([elRef], async (el) => {
          const templateHtml = await resolveTemplateContent(
            templateRef || ":scope > template",
            {
              scope: el,
            }
            // template needs cloning, otherwise it will be removed from the DOM
          );
          const isArray = Array.isArray(result);
          const isObject = !isArray && isPojo(result);
          if (isArray || isObject) {
            el.setAttribute("q-loop", "");
            const existingChildren = getChildren(el).otherChildren;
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
              const returnChildren = entriesResult.map(
                ([resultIndex, resultItem]) => {
                  const resultKey = keyProperty
                    ? resultItem[keyProperty]
                    : hashObject(resultItem);
                  const existingChild = existingChildren.find((c) => {
                    // TODO account for scenario where data matches multiple elements
                    return (
                      resultKey ===
                      getQuarkInternal(c as HTMLElement).getLoopKey()
                    );
                  });
                  if (!existingChild) {
                    // if key is not found, create new element
                    const newChild = setLoopData(
                      document.importNode(templateHtml, true) as Element,
                      resultIndex,
                      resultItem,
                      // use hash for key if key property is not provided
                      !keyProperty ? resultKey : hashObject(resultItem),
                      resultKey
                    );
                    changedElements.push(newChild);
                    return newChild;
                  } else {
                    const hash = !keyProperty
                      ? resultKey
                      : hashObject(resultItem);
                    const internal = getQuarkInternal(
                      existingChild as HTMLElement
                    );
                    let didChange = false;

                    if (resultIndex !== internal.getLoopIndex()) {
                      // if data was re-ordered, update index
                      setLoopData(existingChild, resultIndex);
                      didChange = true;
                    }
                    const existingHash = internal.getLoopHash();
                    const existingKey = internal.getLoopKey();
                    if (hash !== existingHash) {
                      // if data changed, update data and hash. If hash and key were the same, update key with new hash
                      setLoopData(
                        existingChild,
                        undefined,
                        resultItem,
                        hash,
                        existingHash === existingKey ? hash : undefined
                      );
                      didChange = true;
                    }
                    if (didChange) {
                      // if nothing changed, do nothing
                      changedElements.push(existingChild);
                    }
                    return existingChild;
                  }
                }
              );
              return {
                type: "nodes" as const,
                value: returnChildren as Node[],
                after: di.bind([elRef], (el) => {
                  if (entriesResult.length === changedElements.length) {
                    // if all items changed, emit render event on parent
                    el.dispatchEvent(
                      new CustomEvent("element-rendered-children", {
                        bubbles: true,
                      })
                    );
                  } else {
                    // else if not all items changed, emit render event on each changed item
                    changedElements.forEach((c) => {
                      c.dispatchEvent(
                        new CustomEvent("element-rendered-self", {
                          bubbles: true,
                        })
                      );
                    });
                  }
                }),
              };
            } else {
              // remove all children except template
              return {
                type: "nodes" as const,
                value: [],
              };
            }
          }
        }),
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
