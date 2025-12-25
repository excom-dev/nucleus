import {
  isPojo,
  objToAttrs,
  Queue,
  replaceNonTemplateChildren,
} from "@excom-dev/common";
// import { importDev } from "./dev";
import { extractVarNames } from "./lexer";
import { schedulePaint } from "./paint";
import { getQuarkInternal } from "./quark-internal";
import type { ContextField, ExpressionResult } from "./types";
import { resolveVariable } from "./variables";
import { QuarkLogger } from "./utils";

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
//         CommonLogger.info("iterate args", iterateArgs);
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
      QuarkLogger.error({
        method: "resolveExpression",
        message: "Could not resolve expression",
        element,
        script,
        error: [error],
        scope: [scope],
      });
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
  // Listeners and variables set sync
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
      elementInternal.setOrderedListeners(
        hash,
        args.options.rule?.id,
        eventType,
        resultFns
      );
    } else if (key.startsWith("off-")) {
      const eventType = key.replace("off-", "");
      elementInternal.removeListeners(
        hash,
        args.options.rule?.id,
        eventType,
        resultFns
      );
    }
    // heatmapDebug(args);
    return resultFns;
  },
  variable: (args: ContextField) => {
    const result = resolveExpression(args);
    // heatmapDebug(args);
    return result;
  },
  // all attrs and content set async in schedulePaint()
  dataset: (args: ContextField) => {
    const { element, hash } = args;
    const elementInternal = getQuarkInternal(element);
    const result = objToAttrs(resolveExpression(args) || {}, {
      prefix: "data-",
    });
    schedulePaint(() => {
      const attrsToRemove = elementInternal.getAllAttrs(hash);
      Object.entries({
        ...Object.fromEntries(
          // @ts-ignore shut up
          Object.keys(attrsToRemove)
            .map((k) => k.startsWith("data-") && [k, null])
            .filter(Boolean)
        ),
        ...result,
      }).forEach(([k, val]) => {
        elementInternal.setAttr(hash, k, val);
      });
    });
    // heatmapDebug(args);
    return result;
  },
  ariaset: (args: ContextField) => {
    const { element, hash } = args;
    const elementInternal = getQuarkInternal(element);
    const result = objToAttrs(resolveExpression(args) || {}, {
      prefix: "aria-",
    });
    schedulePaint(() => {
      const attrsToRemove = elementInternal.getAllAttrs(hash);
      Object.entries({
        ...Object.fromEntries(
          // @ts-ignore shut up
          Object.keys(attrsToRemove)
            .map((k) => k.startsWith("aria-") && [k, null])
            .filter(Boolean)
        ),
        ...result,
      }).forEach(([k, val]) => {
        elementInternal.setAttr(hash, k, val);
      });
    });
    // heatmapDebug(args);
    return result;
  },
  class: (args: ContextField) => {
    const { element, hash, key } = args;
    const elementInternal = getQuarkInternal(element);
    const result = resolveExpression(args);
    schedulePaint(() => {
      if (typeof result === "string") {
        elementInternal.setAttr(hash, key, result);
      } else if (Array.isArray(result)) {
        element.className = result.join(" ");
      } else if (isPojo(result)) {
        Object.entries(result).forEach(([k, v]) => {
          element.classList.toggle(k, !!v);
        });
      }
    });
    // heatmapDebug(args);
    return result;
  },
  attribute: (args: ContextField) => {
    const { element, hash, key } = args;
    const elementInternal = getQuarkInternal(element);
    const result = resolveExpression(args);
    schedulePaint(() => {
      elementInternal.setAttr(hash, key, result);
    });
    // heatmapDebug(args);
    return result;
  },
  content: (args: ContextField) => {
    const { element, hash, value } = args;
    const elementInternal = getQuarkInternal(element);
    const result = resolveExpression(args);
    if (result) {
      if (typeof result === "object") {
        // set content field as true to avoid sync re-renders
        // setting it before any async operations, so multiple
        // calls in parallel will still result in single render
        elementInternal.setContentAttr(hash);
        new Queue()
          .settle(result)
          .onResolved((state) => {
            const res = state.value as ExpressionResult;
            // iterate() and dangerousHtml() will return type
            // {type: "nodes" | "dangerous", value: Node[] | string, renderCb: () => void}
            // developers can return their own NodeList if they wish to render something special
            if (res?.type === "nodes" || res instanceof NodeList) {
              const nodeArray =
                res?.type === "nodes" ? res.value : Array.from(res);
              schedulePaint(() => {
                replaceNonTemplateChildren(element, nodeArray);
                if (nodeArray.length) {
                  res?.after?.();
                }
              }, 0);
            } else if (res?.type === "html") {
              schedulePaint(() => {
                element.innerHTML = res.value as string;
                res?.after?.();
              }, 0);
            } else if (![undefined, null].includes(res)) {
              schedulePaint(() => {
                element.textContent = res + "";
              }, 0);
            }
            // do nothing if result is nullish
          })
          .onRejected((state) => {
            QuarkLogger.error({
              method: "content",
              message: "Could not render content",
              element,
              expression: value,
              value: [state.value],
            });
          });
      } else {
        schedulePaint(() => {
          element.textContent = result + "";
        }, 0);
      }
    }
    // heatmapDebug(args);
    return result;
  },
};

// function heatmapDebug({ element, hash, key, value, options }: ContextField) {
//   importDev((m) => {
//     if (import.meta.env.VITE_QUARK_HEATMAP === "true") {
//       if (import.meta.env.VITE_QUARK_HEATMAP_REPORT === "SELF") {
//         m.incrementNumberOfPaints(element);
//       }
//       m.appendToAttribute(element, "q-debug", `${key}=${value};`);
//     }
//   });
// }

declare global {
  interface ImportMeta {
    env: Record<string, string | boolean>;
  }
}
