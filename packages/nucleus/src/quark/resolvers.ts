import pathval from "pathval";
import { setListener } from "./listeners";
import type {
  ContextField,
  ContextValue,
  QuarkHtmlElement,
  QuarkOptions,
} from "./types";
import { resolveVariable } from "./variables";
import hashObject from "object-hash";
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
    return `(?:(iterate)\\((.*)\\))`;
  },
  DANGEROUS_HTML() {
    return `(?:(dangerousHtml)\\((.*)\\))`;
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
  const script = newVal.replace(/&/g, `"${element.localName}"`);
  const dependencies = Array.from(
    script.matchAll(new RegExp("\\$[\\w\\d]+", "g"))
  ).map((r) => r[0]);
  const vars = resolveVariable({
    element,
    variable: dependencies,
    options,
  });
  return scopedEval(vars, script);
};

const buildNewChild = (templateHtml, index, obj, newHash = hashObject(obj)) => {
  const newChild = (templateHtml.cloneNode(true) as HTMLElement)
    ?.children?.[0] as QuarkHtmlElement;
  newChild.__quark_index = index;
  newChild.__quark_item = obj;
  newChild.__quark_hash = newHash;
  return newChild;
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
    const iterateMatch = Array.from(
      newVal.matchAll(new RegExp(REGEXES.ITERATE(), "g"))
    )?.[0]?.filter(Boolean);
    if (iterateMatch) {
      const matched = iterateMatch.slice(1);
      const [_, variable] = matched;
      // TODO fix template ref functionality
      const templateRef = null;
      const templateHtml = await resolveTemplate(
        templateRef || ":scope > template",
        templateRef ? undefined : element,
        // no need to clone, since we're cloning in each iteration
        { cloneNode: false }
      );
      const result = resolveExpression({
        element,
        options,
        newVal: variable,
      }) as any[];
      if (Array.isArray(result)) {
        element.setAttribute("q-iterate", "");
        const hasTemplateChild =
          element.children?.[0] instanceof HTMLTemplateElement;
        const existingChildren = hasTemplateChild
          ? [...element.children].slice(1)
          : [...element.children];
        if (result.length) {
          console.log("QUARK: ITERATE:", variable);
          const newElements = [];
          result.forEach((obj, index) => {
            const existingChild = existingChildren[index];
            const newHash = hashObject(obj);
            if (existingChild) {
              if (
                newHash !== (existingChild as QuarkHtmlElement).__quark_hash
              ) {
                const newChild = buildNewChild(
                  templateHtml,
                  index,
                  obj,
                  newHash
                );
                existingChild.replaceWith(newChild);
                newElements.push(newChild);
              }
              // else do nothing, since object is the same
            } else {
              const newChild = buildNewChild(templateHtml, index, obj, newHash);
              element.appendChild(newChild);
              newElements.push(newChild);
            }
          });
          if (result.length < existingChildren.length) {
            existingChildren.slice(result.length).forEach((el) => {
              el.remove();
            });
          }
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
                new CustomEvent("quark-render", {
                  bubbles: true,
                })
              );
            });
          }
        } else {
          // remove all children except template
          existingChildren.forEach((el) => {
            el.remove();
          });
        }
      }
    } else {
      const dangerousMatch = Array.from(
        newVal.matchAll(new RegExp(REGEXES.DANGEROUS_HTML(), "g"))
      )?.[0]?.filter(Boolean);
      if (dangerousMatch) {
        const matched = dangerousMatch.slice(1);
        const [_, variable] = matched;
        const result = resolveExpression({
          element,
          options,
          newVal: variable,
        });
        if (isPrimitive(typeof result)) {
          element.innerHTML = result;
        }
      } else {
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
      const eventType = key.replace("on-", "");
      setListener({ element, hash, eventType, fnList: value, options });
    } else if (isNull) {
      const oldVal = element.getAttribute(key);
      if (oldVal !== null) {
        // console.log("removing attr", el, key, value);
        element.removeAttribute(key);
      }
    } else {
      // Assume this is normal text attribute
      const oldVal = element.getAttribute(key);
      if (oldVal !== value) {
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
