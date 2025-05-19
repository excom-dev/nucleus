import {
  isPojo,
  isPrimitive,
  LOGGER,
  tc,
  camelToDash,
  isNullish,
  wait,
} from "../common";
import { CommonElement } from "./common-element";
import {
  ENV,
  PROPS_TO_DEEP_MERGE,
  PROTECTED_PROP_NAMES,
  PROTECTED_ATTR_NAMES,
  DEFAULT_PROPS,
} from "./nucleus-constants";
import type NucleusElement from "./nucleus-element";
import { NucleusError } from "./nucleus-error";
import type {
  BaseState,
  Config,
  BuiltConfig,
  Effector,
  PropConfig,
  PropConstructor,
  ReturnState,
  DefaultPropName,
} from "./nucleus-types";

export const capitalize = (t: string = ""): string =>
  t.charAt(0).toUpperCase() + t.slice(1);

export const attrToProp = (value: string | null, type: PropConstructor) => {
  switch (type) {
    case "boolean":
      if (value === null) return false;
      else return "string" === typeof value;
    case "number":
      if (value === null) return value;
      else return Number(value);
    case "string":
      if (value === null) return value;
      else return `${value}`;
    case "tokens":
      if (value === null) return [];
      // TODO perhaps polyfill DOMTokenList instead of array?
      return (value || "")
        .split(" ")
        .map((t) => t.trim())
        .filter((t) => t);
    default:
      if (value === null) return value;
      else return value;
  }
};

export const propToAttr = (value: unknown, type: PropConstructor) => {
  switch (type) {
    case "boolean":
      return value || typeof value === "string" ? "" : null;
    case "tokens":
      if (Array.isArray(value)) {
        const v = value.filter((v) => v !== "" && !isNullish(v)).join(" ");
        return v ? v : null;
      } else {
        return null;
      }
    case "number":
      return isNullish(value) ? null : value + "";
    case "string":
      return isNullish(value) ? null : value;
    // else remove attribute
    default:
      return null;
  }
};

export const setAttrFromProp = (
  element: HTMLElement,
  name: string,
  propValue: unknown,
  type: PropConstructor
) => {
  const attrValue = propToAttr(propValue, type);
  const shouldRemove = isNullish(attrValue);
  const oldVal = element.getAttribute(name);
  // condition might be overkill since this is being done in caller setProp
  if (attrValue !== oldVal) {
    element[shouldRemove ? "removeAttribute" : "setAttribute"](
      name,
      attrValue as string
    );
  }
};

export const isBuiltInElement = (el: HTMLElement): boolean =>
  !!el?.nodeName && !el?.nodeName.includes("-");

export const getLifecycleHandlers = (
  obj: Record<string, any>,
  name: string
) => {
  return obj[name] ?? [];
};

export const pushPropCallback = <T>(
  obj: Record<string, any>,
  _name: string | string[],
  fn: T
) => {
  const names = Array.isArray(_name) ? _name : [_name];
  names.forEach((name) => {
    if (!obj[name]) {
      obj[name] = [];
    }
    obj[name].push(fn);
  });
};

export const splicePropCallback = (arr, fn) => {
  const index = arr.indexOf(fn);
  if (index !== -1) {
    arr.splice(index, 1);
  }
};

export const removePropCallback = (
  obj: Record<string, any>,
  _name: string | string[],
  fn: any
) => {
  const names = Array.isArray(_name) ? _name : [_name];
  names.forEach((name) => {
    if (obj[name]) {
      splicePropCallback(obj[name], fn);
    }
  });
};

export const invokeLifecycleHandlers = <CustomElement extends NucleusElement>({
  element,
  handlers,
  args,
  validator,
}: {
  element: CustomElement;
  handlers: Function[];
  args: unknown[];
  validator?: (mutation: BaseState<CustomElement>, args: unknown[]) => boolean;
}) => {
  const returnValues = [];
  let isMutationArray = false;
  for (const fn of handlers) {
    const result = fn.apply(element, args);
    const exec = (stateMutation) => {
      const isArray = Array.isArray(stateMutation);
      isMutationArray = isArray;
      const mutations = isArray ? stateMutation : [stateMutation];
      for (const _mutation of mutations) {
        const execMutation = (mutation) => {
          if (mutation && typeof mutation === "object") {
            if (!validator || validator.call(element, mutation, args)) {
              const returnValue = processStateMutation(element, mutation);
              if (returnValue !== undefined) {
                returnValues.push(returnValue);
              }
            }
          }
        };
        if (_mutation instanceof Promise) {
          _mutation.then((res) => execMutation(res));
        } else {
          execMutation(_mutation);
        }
      }
    };

    if (result instanceof Promise) {
      result.then((res) => exec(res));
    } else {
      exec(result);
    }
  }
  if (handlers.length === 1) {
    return isMutationArray
      ? returnValues.length > 0
        ? returnValues
        : undefined
      : returnValues[0];
  }
};

export function effector<
  El extends NucleusElement,
  T extends Effector<ReturnState<El>>,
  PreV extends (args: Parameters<T>) => boolean,
  PostV extends (s: BaseState<El>, args: Parameters<T>) => boolean
>(
  el: El,
  functionToWrap: T,
  {
    captureSrc = false,
    processAfterSyncHandlers = false,
    elArg = false,
    preValidator = null,
    postValidator = null,
  }: {
    captureSrc?: boolean;
    processAfterSyncHandlers?: boolean;
    elArg?: boolean;
    preValidator?: PreV;
    postValidator?: PostV;
  } = {
    captureSrc: false,
    elArg: false,
    preValidator: null,
    postValidator: null,
  }
): (...args: Parameters<T>) => void {
  const wrapper = function (...args: Parameters<T>) {
    const exec = () => {
      if (!preValidator || preValidator.call(el, args)) {
        return invokeLifecycleHandlers({
          element: el,
          handlers: [functionToWrap],
          args: elArg ? [el, ...args] : args,
          validator: postValidator,
        });
      }
    };
    if (processAfterSyncHandlers) {
      return wait(0).then(() => exec());
    } else {
      return exec();
    }
  };
  // TODO also set src reference for named, non-effector functions?... and compare in common element?
  if (captureSrc) {
    wrapper._effectorSrcString = functionToWrap.toString();
    wrapper._effectorSrc = functionToWrap;
  }
  wrapper._effector = true;
  return wrapper;
}

export const isChildPartialState = (val: unknown, propConfig: PropConfig) =>
  propConfig.type === "element" && isPojo(val);

export const processStateMutation = <El extends NucleusElement>(
  element: El,
  props: Record<string, any>,
  _parent?: El
): void | unknown => {
  let returnValue;
  if (isPojo(props)) {
    Object.entries(props).forEach(([key, value]) => {
      if (typeof key !== "string") {
        throw new NucleusError(
          `Cannot set property \`${key}\` on ${element.localName} - key must be a string.`
        );
      }
      if (typeof CommonElement[key] === "function") {
        if (Array.isArray(value)) {
          if (
            [
              "addListener",
              "addBroadcastListener",
              "removeListener",
              "removeBroadcastListener",
            ].includes(key)
          ) {
            CommonElement[key].apply(element, [
              value[0],
              value[1],
              { ...(value[2] || {}), _parent },
            ]);
          } else if (
            [
              "addListeners",
              "addBroadcastListeners",
              "removeListeners",
              "removeBroadcastListeners",
            ].includes(key)
          ) {
            CommonElement[key].apply(
              element,
              value.map(([type, fn, opts]) => [
                type,
                fn,
                { ...(opts || {}), _parent },
              ])
            );
          } else if (
            ["toggleListeners", "toggleBroadcastListeners"].includes(key)
          ) {
            CommonElement[key].apply(
              element,
              value.map(([type, fn, toggle, opts]) => [
                type,
                fn,
                toggle,
                { ...(opts || {}), _parent },
              ])
            );
          } else {
            CommonElement[key].apply(element, value);
          }
        }
      } else if (key === "returns" && !_parent) {
        returnValue = value;
      } else {
        if (!(key in element)) {
          throw new NucleusError(
            `Cannot set property \`${key}\` on ${element.localName} - property does not exist.`
          );
        }
        const propType = tc(
          () => element?._n_?.subClass?.getPropConfig?.({ prop: key })?.type
        );
        if (
          !key.startsWith("on") &&
          propType === "function" &&
          typeof value === "function"
        ) {
          // if effector
          // TODO revisit effector
          element[key] = effector(element, value);
        } else if (
          key.startsWith("on") &&
          (typeof value === "function" || value === null)
        ) {
          // if listener property, e.g. element.onclick = () => {}
          element[key] = value;
        } else if (typeof element[key] === "function") {
          // if function call
          if (Array.isArray(value)) {
            element[key](...value);
          } else {
            throw new NucleusError(
              `Cannot call function \`${key}\` on ${element.localName} - arguments must be an array.`
            );
          }
        } else if (key === "style") {
          if (isPojo(value)) {
            Object.entries(value).forEach(([k, v]) =>
              (element[key] as CSSStyleDeclaration).setProperty(k, v.toString())
            );
          } else {
            throw new NucleusError(
              `Cannot set property \`style\` on ${element.localName} - value must be an object.`
            );
          }
        } else if (PROPS_TO_DEEP_MERGE.includes(key)) {
          // if deep merge
          Object.assign(element[key], value);
        } else if (key === "mirror" || propType === "element") {
          // recurse if element
          const promiseKey = key === "mirror" ? "mirror" : "element_" + key;
          if (value?.nodeName) {
            // if the element is being set
            element[key] = value;
            element._n_?.resolvePromise(promiseKey, value);
          } else if (isPojo(value)) {
            // if the element is being updated with pojo
            if (element[key]?.nodeName) {
              // if element exists
              processStateMutation(element[key], value, element);
            } else {
              // if element doesn't exist yet, queue state mutation
              // against it once promise is resolved
              element._n_?.promises[promiseKey].promise?.then((el) => {
                processStateMutation(el, value, element);
              });
            }
          } else if (value === null) {
            element[key] = null;
          } else {
            throw new NucleusError(
              `Cannot set property \`${key}\` on ${element.localName} - value must be an element or an object.`
            );
          }
        } else {
          element[key] = value;
        }
      }
    });
  }
  if (returnValue !== undefined) {
    return returnValue;
  }
};

export const cloneCbStruct = <
  T extends Function[],
  R extends Record<string, Function[]>
>(
  o: T | R
) => {
  if (Array.isArray(o)) {
    return [...o] as T;
  } else {
    const clone = {};
    Object.entries(o).forEach(([key, value]) => {
      clone[key] = [...value];
    });
    return clone as R;
  }
};

const determineAttrName = (
  name: string,
  confStr: string | null,
  confObj: PropConfig | null
): false | string => {
  let attrVal;
  if (confStr) {
    const isPrim = isPrimitive(confStr);
    attrVal = isPrim ? camelToDash(name) : false;
  } else {
    if (confObj.attr === false || typeof confObj.attr === "string") {
      return confObj.attr;
    } else {
      const isPrim = isPrimitive(confObj.type);
      attrVal = isPrim ? camelToDash(name) : false;
    }
  }
  if (PROTECTED_ATTR_NAMES.includes(attrVal)) {
    throw new NucleusError(`Cannot use protected attribute: "${attrVal}"`);
  }
  return attrVal;
};

export const buildPropConfig = (
  name: string,
  conf: PropConstructor | PropConfig
): PropConfig => {
  if (PROTECTED_PROP_NAMES.includes(name)) {
    throw new NucleusError(`Cannot use protected prop name: "${name}"`);
  }
  if (ENV === "development") {
    const dummyElement = document.createElement("div");
    if (name in dummyElement) {
      LOGGER.warn(
        `Overriding existing property "${name}". Hope you know what you're doing!`
      );
    }
  }
  if (typeof conf === "string") {
    return {
      type: conf,
      prop: name,
      attr: determineAttrName(name, conf, null),
      notify: conf !== "effector",
      defaultValue: undefined,
    };
  } else if (isPojo(conf)) {
    return {
      type: conf.type,
      prop: name,
      attr: determineAttrName(name, null, conf),
      notify: conf.notify ?? conf.type !== "effector",
      defaultValue: conf.defaultValue ?? undefined,
    };
  } else {
    throw new NucleusError(
      "Incorrect property config: " + JSON.stringify(name)
    );
  }
};

export const buildMirrorConfig = (
  mirrorConfig?: Config["mirror"]
): BuiltConfig["mirror"] | undefined => {
  if (mirrorConfig) {
    const isShadow = ["open", "closed"].includes(mirrorConfig.shadow);
    return {
      tag: mirrorConfig.tag || "div",
      props: mirrorConfig.props || [],
      shadow: isShadow ? mirrorConfig.shadow : undefined,
      create: mirrorConfig.create ?? isShadow,
      defaultSlots: mirrorConfig.defaultSlots ?? isShadow,
    };
  }
};

export const buildConfig = (config: Config): BuiltConfig => ({
  ...config,
  mirror: buildMirrorConfig(config.mirror),
  props: {
    ...Object.keys(DEFAULT_PROPS).reduce((acc, propName) => {
      acc[propName] = buildPropConfig(propName, DEFAULT_PROPS[propName]);
      if (config.reflectDefaultProps?.includes(propName as DefaultPropName)) {
        acc[propName].attr = camelToDash(propName);
      }
      return acc;
    }, {}),
    ...Object.keys(config.props || {}).reduce((acc, propName) => {
      acc[propName] = buildPropConfig(propName, config.props[propName]);
      return acc;
    }, {}),
  },
});
