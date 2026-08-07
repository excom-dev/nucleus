import { extractVarNames } from "./lexer";
import { schedulePaint } from "./paint";
import { getQuarkInternal } from "./quark-internal";
import type { ContextField, ExpressionResult } from "./types";
import { QuarkLogger } from "./utils";
import { resolveVariable } from "./variables";
import { importDevtools } from "@excom-dev/uikit-devtools";
import {
  getChildren,
  isPojo,
  objToAttrs,
  Queue,
  replaceNonTemplateChildren,
} from "@excom-dev/uikit-utils";

/** Clear rendered content. `null` from expressions (e.g. `none`) lands here. */
const wipeContent = (element: Element) => {
  const { templateChild } = getChildren(element);
  if (templateChild) {
    // Keep the source <template>; drop siblings (elements + text).
    replaceNonTemplateChildren(element, []);
  } else {
    element.textContent = "";
  }
};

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
  const script = value?.replace(/&/g, `"${element.localName}"`) ?? "";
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
      return new Function("scope", `with(scope) { return (${script}); }`)(
        scope
      );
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
    // @ts-ignore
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
    heatmapDebug(args);
    return resultFns;
  },
  variable: (args: ContextField) => {
    const result = resolveExpression(args);
    heatmapDebug(args);
    return result;
  },
  // all attrs and content set async in schedulePaint()
  dataset: (args: ContextField) => {
    const { element, hash } = args;
    const elementInternal = getQuarkInternal(element);
    const resolved = resolveExpression(args);
    // `undefined` = no-op; `null` (and other falsy) clears prior data-* attrs
    if (resolved === undefined) {
      heatmapDebug(args);
      return resolved;
    }
    const result = objToAttrs(resolved || {}, {
      prefix: "data-",
      convertNonPrimitives: true,
      preserveKey: false,
    });
    schedulePaint(() => {
      const attrsToRemove = elementInternal.getAllAttrs(hash);
      Object.entries({
        ...Object.fromEntries(
          Object.keys(attrsToRemove)
            .map((k) => k.startsWith("data-") && [k, null])
            .filter(Boolean) as [string, null][]
        ),
        ...result,
      }).forEach(([k, val]) => {
        elementInternal.setAttr(hash, k, val);
      });
    });
    heatmapDebug(args);
    return result;
  },
  ariaset: (args: ContextField) => {
    const { element, hash } = args;
    const elementInternal = getQuarkInternal(element);
    const resolved = resolveExpression(args);
    if (resolved === undefined) {
      heatmapDebug(args);
      return resolved;
    }
    const result = objToAttrs(resolved || {}, {
      prefix: "aria-",
      convertNonPrimitives: true,
      preserveKey: false,
    });
    schedulePaint(() => {
      const attrsToRemove = elementInternal.getAllAttrs(hash);
      Object.entries({
        ...Object.fromEntries(
          Object.keys(attrsToRemove)
            .map((k) => k.startsWith("aria-") && [k, null])
            .filter(Boolean) as [string, null][]
        ),
        ...result,
      }).forEach(([k, val]) => {
        elementInternal.setAttr(hash, k, val);
      });
    });
    heatmapDebug(args);
    return result;
  },
  class: (args: ContextField) => {
    const { element, hash, key } = args;
    const elementInternal = getQuarkInternal(element);
    const result = resolveExpression(args);
    if (result === undefined) {
      heatmapDebug(args);
      return result;
    }
    schedulePaint(() => {
      if (result === null) {
        elementInternal.setAttr(hash, key, null);
      } else if (typeof result === "string") {
        elementInternal.setAttr(hash, key, result);
      } else if (Array.isArray(result)) {
        element.className = result.join(" ");
      } else if (isPojo(result)) {
        Object.entries(result).forEach(([k, v]) => {
          element.classList.toggle(k, !!v);
        });
      }
    });
    heatmapDebug(args);
    return result;
  },
  attribute: (args: ContextField) => {
    const { element, hash, key } = args;
    const elementInternal = getQuarkInternal(element);
    const result = resolveExpression(args);
    // setAttr no-ops on `undefined` and removes on `null`
    schedulePaint(() => {
      elementInternal.setAttr(hash, key, result);
    });
    heatmapDebug(args);
    return result;
  },
  content: (args: ContextField) => {
    const { element, hash, value } = args;
    const elementInternal = getQuarkInternal(element);
    const result = resolveExpression(args);
    // `undefined` = no-op; `null` (e.g. `content: none`) clears rendered content
    if (result === undefined) {
      heatmapDebug(args);
      return result;
    }
    if (result === null) {
      elementInternal.setContentAttr(hash);
      schedulePaint(() => {
        wipeContent(element);
      }, 0);
      heatmapDebug(args);
      return result;
    }
    if (typeof result === "object") {
      // set content field as true to avoid sync re-renders
      // setting it before any async operations, so multiple
      // calls in parallel will still result in single render
      elementInternal.setContentAttr(hash);
      new Queue()
        .settle(result)
        .onResolved((state) => {
          const res = state.value as ExpressionResult;
          // iterate() / template() / dangerousHtml() settle to
          // {type, value, after?} — or null to wipe / undefined to no-op
          if (res === undefined) return;
          if (res === null) {
            schedulePaint(() => {
              wipeContent(element);
            }, 0);
            return;
          }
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
          } else {
            schedulePaint(() => {
              element.textContent = res + "";
            }, 0);
          }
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
    heatmapDebug(args);
    return result;
  },
};

function heatmapDebug({ element, key, value }: ContextField) {
  importDevtools((m) => {
    if (import.meta.env.VITE_QUARK_HEATMAP === "true") {
      if (import.meta.env.VITE_QUARK_HEATMAP_REPORT === "SELF") {
        m.incrementNumberOfPaints(element);
      }
      m.appendToAttribute(element, "q-debug", `${key}=${value};`);
    }
  });
}
