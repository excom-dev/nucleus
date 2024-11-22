import pathval from "pathval";
import { setListener } from "./listeners";
import { trackMutation } from "./mutation-tracker";
import type {
  ContextField,
  ContextValue,
  QuarkHtmlElement,
  QuarkOptions,
} from "./types";
import { resolveVariable } from "./variables";
import hash from "object-hash";
import {
  isPrimitive,
  resolveTemplate,
  LOGGER,
  incrementNumberOfPaints,
  appendToAttribute,
} from "../common";
// import { DiffDOM } from "diff-dom";
// const dd = new DiffDOM();

// TODO reuse with nucleus
const isNullish = (value: unknown): boolean =>
  // @ts-ignore
  [null, undefined].includes(value);

const setAttr = (
  el: HTMLElement,
  name: string,
  value: string | null | undefined | unknown | boolean
) => {
  const _val = typeof value === "boolean" ? (value ? "" : null) : value;
  const shouldRemove = isNullish(_val);
  const oldVal = el.getAttribute(name);
  // condition might be overkill since this is being done in caller setProp
  if (_val !== oldVal) {
    // console.log("setting attr", el, name, value, shouldRemove);
    el[shouldRemove ? "removeAttribute" : "setAttribute"](name, _val as string);
  }
};

const REGEXES = {
  VARIABLE() {
    return "\\$([a-z0-9A-Z]*)\\.?(.*)?";
  },
  ITERATE() {
    return `(?:(iterate)\\("(.*)",.(.*)\\))|(?:(dangerousHtml)\\((.*)\\))`;
  },
};

// token map
const T = {
  identifier({ type, value }) {
    return value;
  },
  function({ type, value }) {
    const name = T.identifier(value.find(({ type }) => type === "identifier"));
    const args = T.arguments(value.find(({ type }) => type === "arguments"));
    return {
      iterate: (...iterateArgs) => {
        LOGGER.info("iterate args", iterateArgs);
      },
    }[name](...args);
  },
  arguments({ type, value }) {
    return value
      .map((token) => {
        return T[token.type](token);
      })
      .filter((v) => v !== ",");
  },
  punctuation({ type, value }) {
    return value;
  },
  string_double({ type, value }) {
    return value;
  },
  variable({ type, value }) {
    return value;
  },
  parentheses({ type, value }) {
    return value;
  },
};
const resolveExpression = ({
  element,
  options,
  newVal,
}: {
  element: QuarkHtmlElement;
  options: QuarkOptions;
  newVal: string;
}) => {
  // [
  //   `iterate`,
  //   [
  //     `"#template-sightings"`,
  //     `data`,
  //     [`'data-fetcher[action*="sightings"]'`],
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
    } catch (_) {
      console.error("Quark: resolveExpression error", element, script, [scope]);
    }
  };
  return scopedEval(
    resolveVariable({
      element,
      variable: null,
      options,
    }),
    newVal.replace(/&/g, `"${element.localName}"`)
  );
};

const renderChildren = async ({
  element,
  rendererMatch,
  options,
}: ContextValue & { rendererMatch: string[] }) => {
  const matched = rendererMatch.slice(1);
  const [fnName] = matched;
  if (fnName === "iterate") {
    const [_, templateRef, variable] = matched;
    const templateHtml = await resolveTemplate(templateRef);
    const dataArray = resolveExpression({
      element,
      options,
      newVal: variable,
    }) as any[];
    if (dataArray) {
      const oldHash = element.getAttribute("quark-data-hash") || "";
      const newHash = hash(dataArray);
      if (oldHash !== newHash) {
        const children = dataArray
          .map((data, index) => {
            const item = (templateHtml.cloneNode(true) as HTMLElement)
              ?.children?.[0] as QuarkHtmlElement;
            item.__quark_item = data;
            item.__quark_index = index;
            return item;
          })
          .filter(Boolean);
        // TODO: diff?
        // const newValStr = `<div class="_iterator">${children
        //   .map((c) => c.outerHTML)
        //   .join("")}</div>`;
        // const oldValStr = `<div class="_iterator">${el.innerHTML}</div>`;
        // const diff = dd.diff(oldValStr, newValStr);
        // console.log("diff", el, diff);
        // if (diff) {
        //   dd.apply(el, diff);
        //   Array.from(el.children).forEach((node, i) => {
        //     if (node) {
        //       // @ts-ignore
        //       node.__quark_item = dataArray[i];
        //     }
        //   });
        // }
        // TODO move this mutation up caller chain? To keep this function immutable?
        element.setAttribute("quark-data-hash", newHash);
        return children;
      }
    } else {
      // TODO what to do when variable is not found?
      return [];
    }
  } else if (fnName === "dangerousHtml") {
    const [_, variable] = matched;
    return resolveExpression({
      element,
      options,
      newVal: variable,
    });
  }
};

export const VALUE_RESOLVERS = {
  text({ element, key, newVal, options }: ContextField & { key: string }) {
    return resolveExpression({ element, options, newVal });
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
  async htmlOrText({
    element,
    plain,
    hash,
    key,
    value,
    isNull,
    oldVal,
    newVal,
    options,
  }: ContextValue) {
    trackMutation(element, key, "set");
    const rendererMatch = Array.from(
      newVal.matchAll(new RegExp(REGEXES.ITERATE(), "g"))
    )?.[0]?.filter(Boolean);
    if (rendererMatch) {
      const result = await renderChildren({
        element,
        plain,
        hash,
        key,
        value,
        isNull,
        oldVal,
        newVal,
        options,
        rendererMatch,
      });
      if (isPrimitive(typeof result)) {
        element.innerText = result;
      } else if (Array.isArray(result)) {
        element.replaceChildren(...result);
        if (result.length) {
          element.dispatchEvent(
            new CustomEvent("quark-render", { bubbles: true })
          );
        }
      }
    } else {
      // console.log("painting html", el, key, value);
      const result = await this.text({
        element,
        plain,
        hash,
        key,
        value,
        isNull,
        oldVal,
        newVal,
        options,
      });
      element.textContent = result;
    }
  },
};

export const FIELD_RESOLVERS = {
  content: async (args: ContextField) => {
    const { element, plain, hash, key, value, options } = args;
    const isNull = value === null;
    const oldVal = element.textContent;
    const newVal = isNull ? "" : value;
    // TODO: this condition shouldn't run for variables... right?
    if (oldVal !== newVal) {
      const result = await VALUE_RESOLVERS.htmlOrText({
        element,
        plain,
        hash,
        key,
        value,
        isNull,
        oldVal,
        newVal,
        options,
      });
    }
    heatmapDebug(args);
  },
  variable: (args: ContextField) => {
    const { element, plain, hash, key, value, options } = args;
    return VALUE_RESOLVERS.text({
      element,
      plain,
      hash,
      key,
      value,
      isNull: false,
      oldVal: null,
      newVal: value,
      options,
    });
  },
  default: (args: ContextField) => {
    const { element, plain, hash, key, value, options } = args;
    const isNull = value === null;
    if (key.startsWith("on-")) {
      // Don't think trackMutation is needed here
      const eventType = key.replace("on-", "");
      setListener({ element, hash, eventType, fnList: value, options });
    } else if (isNull) {
      const oldVal = element.getAttribute(key);
      if (oldVal !== null) {
        trackMutation(element, key, "set");
        // console.log("removing attr", el, key, value);
        element.removeAttribute(key);
      }
    } else {
      // Assume this is normal text attribute
      const oldVal = element.getAttribute(key);
      if (oldVal !== value) {
        trackMutation(element, key, "set");
        return setAttr(
          element,
          key,
          VALUE_RESOLVERS.text({
            element,
            plain,
            hash,
            key,
            value,
            isNull,
            oldVal,
            newVal: value,
            options,
          })
        );
      }
    }
    heatmapDebug(args);
  },
};

const DEBUG = {
  // heatmap: {
  // report: "SELF"
  // }
};

function heatmapDebug({
  element,
  plain,
  hash,
  key,
  value,
  options,
}: ContextField) {
  if (DEBUG?.heatmap) {
    if (DEBUG.heatmap.report === "SELF") {
      incrementNumberOfPaints(element);
    }
    appendToAttribute(element, "quark-debug", `${key}=${value};`);
  }
}
