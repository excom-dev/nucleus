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
import { getNamespace } from "./get-namespace";
import {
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
  PropTypeKey,
  ReturnState,
  DefaultPropName,
  AnyFunction,
  Obj,
  AllowFalsyState,
  KeyedLifecyleCallbacks,
} from "./nucleus-types";

export const capitalize = (t: string = ""): string =>
  t.charAt(0).toUpperCase() + t.slice(1);

export const attrToProp = (value: string | null, type: PropTypeKey) => {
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

export const propToAttr = (value: unknown, type: PropTypeKey) => {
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

export const propIsTruthy = (value: unknown, type: PropTypeKey): boolean => {
  switch (type) {
    case "boolean":
      return !!value;
    case "number":
      return !isNullish(value);
    case "string":
      return !isNullish(value) && value !== "";
    case "tokens":
      return Array.isArray(value);
    default:
      return !isNullish(value);
  }
};

export const setAttrFromProp = (
  element: HTMLElement,
  name: string,
  propValue: unknown,
  type: PropTypeKey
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
  obj: KeyedLifecyleCallbacks,
  name: string
) => {
  return obj[name] ?? [];
};

export const pushPropCallback = <T extends AnyFunction>(
  obj: KeyedLifecyleCallbacks,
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
  obj: Obj,
  _name: string | string[],
  fn: AnyFunction
) => {
  const names = Array.isArray(_name) ? _name : [_name];
  names.forEach((name) => {
    if (obj[name]) {
      splicePropCallback(obj[name], fn);
    }
  });
};
const unwrapValue = (valOrPromise, cb) => {
  if (valOrPromise instanceof Promise) {
    return valOrPromise.then((a) => cb(a));
  } else {
    return cb(valOrPromise);
  }
};
const waitSequentially = async (
  fns: Array<AnyFunction | Promise<any>>
): Promise<Array<unknown>> => {
  const results: Array<AnyFunction | Promise<any>> = [];
  for (const fn of fns) {
    if (fn instanceof Promise) {
      results.push(await fn);
    } else if (typeof fn === "function") {
      results.push(fn());
    } else {
      throw new NucleusError(
        `Invalid function or promise in execInOrder: ${fn}`
      );
    }
  }
  return results;
};
export const execFns = (
  fns: Array<AnyFunction | Promise<any>>,
  opts?: { sequential: boolean }
): Array<unknown> | Promise<Array<unknown>> => {
  const isSync = fns.every((fn) => !(fn instanceof Promise));
  if (isSync) {
    return fns.map((fn) => (fn instanceof Function ? fn() : undefined));
  } else if (opts?.sequential) {
    return waitSequentially(fns);
  } else {
    return Promise.all(fns.map((fn) => (fn instanceof Promise ? fn : fn())));
  }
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
  const processStateObject = (state) => {
    if (state && typeof state === "object") {
      // if passed validator, check if it returns true
      if (!validator || validator.call(element, state, args)) {
        const returnValue = processStateMutation(element, state);
        // return a "meta" object, instructing nucleus what to do with
        // the result of each state mutation
        return {
          value: returnValue,
          returnsKeyExists: "returns" in state,
        };
      }
    }
  };
  const processHandlerReturn = (handlerReturn) =>
    unwrapValue(
      execFns(
        (Array.isArray(handlerReturn) ? handlerReturn : [handlerReturn]).map(
          (state) => (state instanceof Promise ? state : () => state)
        ),
        // returned state objects within a single handler are executed sequentially
        { sequential: true }
      ),
      (r) => r.map(processStateObject)
    );

  return unwrapValue(
    execFns(
      handlers.map((handler) => {
        const r = handler.apply(element, args);
        return r instanceof Promise ? r : () => r;
      })
    ),
    // multiple handlers are executed in parallel
    (r) => r.map(processHandlerReturn)
  );
};

export function effector<
  El extends NucleusElement,
  T extends Effector<unknown[], ReturnState<El>>,
  PreV extends (args: Parameters<T>) => boolean,
  PostV extends (s: BaseState<El>, args: Parameters<T>) => boolean
>(
  el: El,
  functionToWrap: T,
  {
    processAfterSyncHandlers = false,
    elArg = false,
    preValidator = undefined,
    postValidator = undefined,
  }: {
    processAfterSyncHandlers?: boolean;
    elArg?: boolean;
    preValidator?: PreV;
    postValidator?: PostV;
  } = {
    processAfterSyncHandlers: false,
    elArg: false,
    preValidator: undefined,
    postValidator: undefined,
  }
) {
  const wrapper = function (
    ...args: Parameters<T>
  ): typeof processAfterSyncHandlers extends true ? Promise<unknown> : unknown {
    const exec = () => {
      if (!preValidator || preValidator.call(el, args)) {
        return invokeLifecycleHandlers({
          element: el,
          handlers: [functionToWrap],
          args: elArg ? [el, ...args] : args,
          validator: postValidator,
        });
      } else {
        return [[]];
      }
    };

    return unwrapValue(processAfterSyncHandlers ? wait(0) : undefined, () =>
      unwrapValue(exec(), (r) =>
        // we only pass one handler to invokeLifecycleHandlers, so there will only be one item in result array
        unwrapValue(r[0], (multipleHandlerResults) => {
          // if one `returns` key exists, return its value
          // if multiple `returns` keys exist, return an array of their values
          const handlerResults = multipleHandlerResults?.filter(
            (r) => r?.value !== undefined
          );
          if (handlerResults?.length > 0) {
            const numberOfReturnKeys = handlerResults.reduce(
              (acc, { returnsKeyExists }) => acc + (returnsKeyExists ? 1 : 0),
              0
            );
            return numberOfReturnKeys > 1
              ? handlerResults.map((r) => r.value)
              : handlerResults[0]?.value;
          }
        })
      )
    );
  };
  wrapper._effector = true;
  return wrapper;
}

export const isChildPartialState = (val: unknown, propConfig: PropConfig) =>
  propConfig.type === "element" && isPojo(val);

export const processStateMutation = <El extends NucleusElement>(
  element: El,
  _props: AllowFalsyState<Obj>,
  _parent?: El
): void | unknown => {
  let returnValue;
  if (isPojo(_props)) {
    const props = _props as Obj;
    if (import.meta.env.VITE_NUCLEUS_DEBUG_STATE) {
      if (typeof element?.getAttribute("n-debug-state") === "string") {
        const internal = getNamespace(element);
        const trace = new Error().stack?.split("\n").slice(2).join("\n") || "";
        internal.debug.state.push({ trace, state: { ...props } });
      }
    }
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
        // BUG: unfortunately, happy-dom does not define property keys on elements, so this check breaks
        // tests. Added `!import.meta.env.TEST` check to avoid throwing error in tests, but it means
        // there is now a discrepancy between test and non-test env behavior.
        if (!(key in element) && !import.meta.env.TEST) {
          throw new NucleusError(
            `Cannot set property \`${key}\` on ${element.localName} - property does not exist.`
          );
        }
        const propType = tc(
          () => element?._n_?.subClass?.getPropConfig?.({ prop: key })?.type
        );
        if (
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
        } else if (PROPS_TO_DEEP_MERGE.includes(key)) {
          try {
            Object.assign(element[key], value);
          } catch (e) {
            throw new NucleusError(
              `Cannot set property \`${key}\` on ${element.localName} ${
                isPojo(value) ? "" : "- value must be an object."
              }`
            );
            // if deep merge
          }
        } else if (key === "renderRoot" || propType === "element") {
          // recurse if element
          const promiseKey = key === "renderRoot" ? "renderRoot" : "element_" + key;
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
    if (confObj?.attr === false || typeof confObj?.attr === "string") {
      return confObj.attr;
    } else {
      const isPrim = isPrimitive(confObj?.type);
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
  conf: PropTypeKey | PropConfig
): PropConfig => {
  if (PROTECTED_PROP_NAMES.includes(name)) {
    throw new NucleusError(`Cannot use protected prop name: "${name}"`);
  }
  if (import.meta.env.DEV) {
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

export const buildRootConfig = (
  rootConfig?: Config["renderRoot"]
): BuiltConfig["renderRoot"] | undefined => {
  if (rootConfig) {
    const isShadow = ["open", "closed"].includes(rootConfig.shadow as string);
    return {
      tag: rootConfig.tag || "div",
      shadow: isShadow ? rootConfig.shadow : undefined,
      defaultSlots: rootConfig.defaultSlots ?? isShadow,
    };
  }
};

export const buildConfig = (config: Config): BuiltConfig => ({
  ...config,
  renderRoot: buildRootConfig(config.renderRoot),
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
