import {
  appendToAttribute,
  incrementNumberOfPaints,
  isPojo,
  objToAttrs,
  replaceNonTemplateChildren,
} from "../common";
import { extractVarNames } from "./lexer";
import { getQuarkInternal } from "./quark-internal";
import type { ContextField } from "./types";
import { resolveVariable } from "./variables";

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

const resolveExpression = ({ element, options, value }: ContextField) => {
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

export const resolveField = (args: ContextField) => {
  let key: string;
  if (args.key.startsWith("$")) {
    key = "variable";
  } else if (args.key.startsWith("on-") || args.key.startsWith("off-")) {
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
    let result = resolveExpression(args);
    if (result) {
      if (typeof result === "object") {
        try {
          result = await result;
          // iterate() and dangerousHtml() will return type
          // {type: "children" | "dangerous", value: Node[] | string, renderCb: () => void}
          if (Array.isArray(result) || result?.type === "children") {
            const nodeArray = Array.isArray(result) ? result : result.value;
            replaceNonTemplateChildren(args.element, nodeArray);
            if (nodeArray.length) {
              result?.renderCb?.();
            }
          } else if (result?.type === "dangerous") {
            args.element.innerHTML = result.value as string;
            result.renderCb();
          }
          const elementInternal = getQuarkInternal(args.element);
          // set content field as true to avoid sync re-renders
          elementInternal.setAttr(args.hash, "content", true);
        } catch (error) {
          console.error(
            "Quark: could not resolve content field",
            args.element,
            args.value,
            [error]
          );
        }
      } else {
        args.element.textContent = result + "";
      }
    }
    heatmapDebug(args);
    return result;
  },
  variable: (args: ContextField) => {
    const result = resolveExpression(args);
    heatmapDebug(args);
    return result;
  },
  dataset: (args: ContextField) => {
    const elementInternal = getQuarkInternal(args.element);
    const result = objToAttrs(resolveExpression(args) || {}, {
      prefix: "data-",
    });
    Object.entries(result).forEach(([k, val]) => {
      elementInternal.setAttr(args.hash, k, val);
    });
    heatmapDebug(args);
    return result;
  },
  ariaset: (args: ContextField) => {
    const elementInternal = getQuarkInternal(args.element);
    const result = objToAttrs(resolveExpression(args) || {}, {
      prefix: "aria-",
    });
    Object.entries(result).forEach(([k, val]) => {
      elementInternal.setAttr(args.hash, k, val);
    });
    heatmapDebug(args);
    return result;
  },
  listener: (args: ContextField) => {
    const { element, hash, key, value } = args;
    const elementInternal = getQuarkInternal(element);
    const resultFns = value
      // TODO: remove when proper parser is implemented
      .split(",")
      .map((expressionString) =>
        resolveExpression({ ...args, value: expressionString.trim() })
      );
    if (key.startsWith("on-")) {
      const eventType = key.replace("on-", "");
      elementInternal.setOrderedListeners(hash, eventType, resultFns);
    } else if (key.startsWith("off-")) {
      const eventType = key.replace("off-", "");
      elementInternal.removeListeners(hash, eventType, resultFns);
    }
    heatmapDebug(args);
    return resultFns;
  },
  class: (args: ContextField) => {
    const elementInternal = getQuarkInternal(args.element);
    const result = resolveExpression(args);
    if (typeof result === "string") {
      elementInternal.setAttr(args.hash, args.key, result);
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
    const elementInternal = getQuarkInternal(args.element);
    const result = resolveExpression(args);
    elementInternal.setAttr(args.hash, args.key, result);
    heatmapDebug(args);
    return result;
  },
};

function heatmapDebug({ element, hash, key, value, options }: ContextField) {
  if (import.meta.env.VITE_QUARK_HEATMAP === "true") {
    if (import.meta.env.VITE_QUARK_HEATMAP_REPORT === "SELF") {
      incrementNumberOfPaints(element);
    }
    appendToAttribute(element, "q-debug", `${key}=${value};`);
  }
}
