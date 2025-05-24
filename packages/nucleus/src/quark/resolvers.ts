import type { ContextField, QuarkOptions } from "./types";
import { resolveVariable } from "./variables";
import hashObject from "object-hash";
import {
  isPrimitive,
  resolveTemplateContent,
  LOGGER,
  incrementNumberOfPaints,
  appendToAttribute,
  objToAttrs,
  isPojo,
  getChildren,
  replaceNonTemplateChildren,
} from "../common";
import { extractVarNames } from "./lexer";
import { getQuarkInternal, TQuarkElement } from "./quark-internal";

// token map
// const T = {
//   identifier({ type, value }) {
//     return value;
//   },
//   function({ type, value }) {
//     const name = T.identifier(value.find(({ type }) => type === "identifier"));
//     const args = T.arguments(value.find(({ type }) => type === "arguments"));
//     return {
//       iterate: (...iterateArgs) => {
//         LOGGER.info("iterate args", iterateArgs);
//       },
//     }[name](...args);
//   },
//   arguments({ type, value }) {
//     return value
//       .map((token) => {
//         return T[token.type](token);
//       })
//       .filter((v) => v !== ",");
//   },
//   punctuation({ type, value }) {
//     return value;
//   },
//   string_double({ type, value }) {
//     return value;
//   },
//   variable({ type, value }) {
//     return value;
//   },
//   parentheses({ type, value }) {
//     return value;
//   },
// };

const REGEXES = {
  VARIABLE() {
    return "\\$([a-z0-9A-Z]*)\\.?(.*)?";
  },
  ITERATE() {
    return `(?:(iterate)\\((.*)\\))`;
  },
  DANGEROUS_HTML() {
    return `(?:(dangerousHtml)\\((.*)\\))`;
  },
};
const resolveExpression = ({
  element,
  options,
  value,
}: {
  element: TQuarkElement;
  options: QuarkOptions;
  value: string;
}) => {
  const script = value.replace(/&/g, `"${element.localName}"`);
  const dependencies = extractVarNames(script);
  const vars = resolveVariable({
    element,
    variable: dependencies,
    options,
  });
  // [
  //   `iterate`,
  //   [
  //     `"#template-sightings"`,
  //     `data`,
  //     [`'provider-fetch[action*="sightings"]'`],
  //     `.body`,
  //   ],
  // ];
  // DONT JUDGE MEEEEEEE
  const scopedEval = (scope: Record<string, any>, script: string) => {
    try {
      return Function(
        `"use strict"; const {${Object.keys(scope).join(
          ","
        )}} = this; return(${script})`
      ).bind(scope)();
    } catch (error) {
      console.error(
        "Quark: resolveExpression error",
        element,
        script,
        [error],
        [scope]
      );
    }
  };
  return scopedEval(vars, script);
};

const buildNewChild = (templateHtml, index, obj, newHash = hashObject(obj)) => {
  const newChild = templateHtml.cloneNode(true) as HTMLElement as TQuarkElement;
  const quarkInternal = getQuarkInternal(newChild);
  quarkInternal.setLoopIndex(index);
  quarkInternal.setLoopItem(obj);
  quarkInternal.setLoopHash(newHash);
  return newChild;
};

export const VALUE_RESOLVERS = {
  default({ element, value, options }: ContextField) {
    return resolveExpression({ element, options, value });
    // const variableMatch = Array.from(
    //   newVal.matchAll(new RegExp(REGEXES.VARIABLE(), "g"))
    //   )?.[0];
    // if (variableMatch) {
    // const [variable, pv] = variableMatch.slice(1);
    // const resolved = resolveVariable({ element, variable, options });
    // if (resolved) {
    //   const val = pv ? pathval.getPathValue(resolved, pv) : resolved;
    //   // console.log("painting text", el, key, root, variable, _val, pv, val);
    //   // TODO val needs to be stringifiable. Currently, it can be even an HTMLElement. What to do?
    //   return val;
    // } else {
    // TODO: what to do when variable is not found?
    // null will wipe out result
    // return null;
    // }
    // } else {
    // console.log("painting text", el, key, newVal);
    // return newVal;
    // }
  },
  attrset({ element, key, value, options }: ContextField) {
    return objToAttrs(resolveExpression({ element, options, value }), {
      prefix: key === "dataset" ? "data-" : key === "ariaset" ? "aria-" : "",
    });
  },
  async htmlOrDefault(args: ContextField): Promise<
    | {
        type: "children";
        value: Node[];
        renderCb?: () => void;
      }
    | {
        type: "dangerous";
        value: string;
        renderCb?: () => void;
      }
    | string
    | undefined
  > {
    const { element, hash, key, value, options } = args;
    const iterateMatch = Array.from(
      value.matchAll(new RegExp(REGEXES.ITERATE(), "g"))
    )?.[0]?.filter(Boolean);
    if (iterateMatch) {
      const matched = iterateMatch.slice(1);
      const [_, variable] = matched;
      // TODO fix template ref functionality
      const templateRef = null;
      const templateHtml = await resolveTemplateContent(
        templateRef || ":scope > template",
        templateRef ? undefined : element,
        // this needs cloning, otherwise it will be removed from the DOM
        { cloneNode: true }
      );
      const result = resolveExpression({
        element,
        options,
        value: variable,
      }) as any[];
      if (Array.isArray(result)) {
        element.setAttribute("q-loop", "");
        const existingChildren = getChildren(element).otherChildren;
        if (result.length) {
          console.log("QUARK: ITERATE:", variable);
          const newElements = [];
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
            type: "children",
            value: returnChildren as Node[],
            renderCb: () => {
              if (result.length === newElements.length) {
                // if all items changed, emit render event on parent
                element.dispatchEvent(
                  new CustomEvent("quark-render", {
                    bubbles: true,
                  })
                );
              } else {
                // else if not all items changed, emit render event on each changed item
                newElements.forEach((el) => {
                  el.dispatchEvent(
                    new CustomEvent("quark-render-self", {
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
            type: "children",
            value: [],
          };
        }
      }
    } else {
      const dangerousMatch = Array.from(
        value.matchAll(new RegExp(REGEXES.DANGEROUS_HTML(), "g"))
      )?.[0]?.filter(Boolean);
      if (dangerousMatch) {
        const matched = dangerousMatch.slice(1);
        const [_, variable] = matched;
        const result = resolveExpression({
          element,
          options,
          value: variable,
        });
        if (isPrimitive(typeof result)) {
          return {
            type: "dangerous",
            value: result as string,
            renderCb: () => {
              if (result.length) {
                element.dispatchEvent(
                  new CustomEvent("quark-render", {
                    bubbles: true,
                  })
                );
              }
            },
          };
        }
      } else {
        const result = await VALUE_RESOLVERS.default(args);
        element.textContent = result;
      }
    }
  },
};

export const resolveField = (args: ContextField) => {
  let key: string;
  if (args.key.startsWith("$")) {
    key = "variable";
  } else if (args.key.startsWith("on-")) {
    key = "listener";
  } else if (args.key in FIELD_RESOLVERS) {
    key = args.key;
  } else {
    key = "attribute";
  }
  return FIELD_RESOLVERS[key](args);
};

export const FIELD_RESOLVERS = {
  content: async (args: ContextField) => {
    const result = await VALUE_RESOLVERS.htmlOrDefault(args);
    if (result) {
      if (typeof result === "string") {
        args.element.textContent = result;
      } else if (result.type === "children") {
        if (result.value?.length) {
          replaceNonTemplateChildren(args.element, result.value);
          result.renderCb();
        } else {
          const existingChildren = getChildren(args.element).otherChildren;
          existingChildren.forEach((el) => {
            el.remove();
          });
        }
      } else if (result.type === "dangerous") {
        args.element.innerHTML = result.value as string;
        result.renderCb();
      }
    }
    heatmapDebug(args);
    return result;
  },
  variable: (args: ContextField) => {
    const result = VALUE_RESOLVERS.default(args);
    heatmapDebug(args);
    return result;
  },
  dataset: (args: ContextField) => {
    const quarkInternal = getQuarkInternal(args.element);
    const result = VALUE_RESOLVERS.attrset(args);
    Object.entries(result).forEach(([k, val]) => {
      quarkInternal.setAttr(args.hash, k, val);
    });
    heatmapDebug(args);
    return result;
  },
  ariaset: (args: ContextField) => {
    const quarkInternal = getQuarkInternal(args.element);
    const result = VALUE_RESOLVERS.attrset(args);
    Object.entries(result).forEach(([k, val]) => {
      quarkInternal.setAttr(args.hash, k, val);
    });
    heatmapDebug(args);
    return result;
  },
  listener: (args: ContextField) => {
    const { element, hash, key, value, options } = args;
    const quarkInternal = getQuarkInternal(element);
    const eventType = key.replace("on-", "");
    const result = quarkInternal.setListener(hash, eventType, value, options);
    heatmapDebug(args);
    return result;
  },
  class: (args: ContextField) => {
    const quarkInternal = getQuarkInternal(args.element);
    const result = VALUE_RESOLVERS.default(args);
    if (typeof result === "string") {
      quarkInternal.setAttr(args.hash, args.key, result);
    } else if (Array.isArray(result)) {
      args.element.className = result.join(" ");
    } else if (isPojo(result)) {
      Object.entries(result).forEach(([k, v]) => {
        args.element.classList.toggle(k, !!v);
      });
    }
    heatmapDebug(args);
    return result;
  },
  attribute: (args: ContextField) => {
    const quarkInternal = getQuarkInternal(args.element);
    const result = VALUE_RESOLVERS.default(args);
    quarkInternal.setAttr(args.hash, args.key, result);
    heatmapDebug(args);
    return result;
  },
};

const DEBUG = {
  // heatmap: {
  // report: "SELF"
  // }
};

function heatmapDebug({ element, hash, key, value, options }: ContextField) {
  if (DEBUG?.heatmap) {
    if (DEBUG.heatmap.report === "SELF") {
      incrementNumberOfPaints(element);
    }
    appendToAttribute(element, "q-debug", `${key}=${value};`);
  }
}
