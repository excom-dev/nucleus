import { isPojo, tc, wait } from "../../common";
import CommonElement, { getNamespace } from "../common-element";
import { PROPS_TO_DEEP_MERGE } from "../constants";
import type NucleusElement from "../nucleus-element";
import { NucleusError } from "../nucleus-error";
import type {
  AllowFalsyState,
  AnyFunction,
  BaseState,
  BuiltPropConfig,
  Effector,
  Obj,
  ReturnState,
} from "../types";

export const unwrapValue = (valOrPromise, cb) => {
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
  fns: Array<AnyFunction | Promise<any>>
): Array<unknown> | Promise<Array<unknown>> => {
  const isSync = fns.every((fn) => !(fn instanceof Promise));
  if (isSync) {
    return fns.map((fn) => (fn instanceof Function ? fn() : undefined));
  } else {
    return waitSequentially(fns);
  }
};

const proccessEffectorReturn = (_returnArray) => {
  // if one `returns` key exists, return its value
  // if multiple `returns` keys exist, return an array of their values
  const returnArray = _returnArray?.filter((r) => r?.value !== undefined);
  if (returnArray?.length > 0) {
    const numberOfReturnKeys = returnArray.reduce(
      (acc, { returnsKeyExists }) => acc + (returnsKeyExists ? 1 : 0),
      0
    );
    return numberOfReturnKeys > 1
      ? returnArray.map((r) => r.value)
      : returnArray[0]?.value;
  }
};

export function effector<
  El extends NucleusElement,
  T extends Effector<unknown[], ReturnState<El>>,
  PreV extends (args: Parameters<T>) => boolean,
  PostV extends (args: Parameters<T>, s: BaseState<El>) => boolean
>(
  functionToWrap: T,
  {
    processAfterSyncHandlers,
    omitElementArg,
    preValidator,
    postValidator,
  }: {
    processAfterSyncHandlers?: boolean;
    omitElementArg?: boolean;
    preValidator?: PreV;
    postValidator?: PostV;
  } = {}
) {
  const wrapper = function (
    ...args: Parameters<T>
  ): typeof processAfterSyncHandlers extends true ? Promise<unknown> : unknown {
    const el: El = this;
    const execEffector = () => {
      const fullArgs = [el, ...args];
      const _args = omitElementArg ? args : fullArgs;
      if (!preValidator || preValidator.call(el, fullArgs)) {
        const processStateObject = (state) => {
          // if passed validator, check if it returns true
          if (
            state &&
            (!postValidator || postValidator.call(el, fullArgs, state))
          ) {
            const returnValue = processStateMutation(el, state);
            // return a "meta" object, instructing nucleus what to do with
            // the result of each state mutation
            return {
              value: returnValue,
              returnsKeyExists: "returns" in state,
            };
          }
        };

        return unwrapValue(functionToWrap.apply(el, _args), (handlerReturn) =>
          unwrapValue(
            execFns(
              (Array.isArray(handlerReturn)
                ? handlerReturn
                : [handlerReturn]
              ).map((state) => (state instanceof Promise ? state : () => state))
            ),
            (r) => r.map(processStateObject)
          )
        );
      } else {
        return [];
      }
    };

    return unwrapValue(processAfterSyncHandlers ? wait(0) : undefined, () =>
      unwrapValue(execEffector(), proccessEffectorReturn)
    );
  };
  wrapper._effectorSrc = functionToWrap;
  return wrapper;
}

export const isChildPartialState = (
  val: unknown,
  propConfig: BuiltPropConfig
) => propConfig.type === "element" && isPojo(val);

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
              `Cannot call function \`${key}\` on ${element.localName} - arguments must be an array. Received: ${JSON.stringify(value)}`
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
          if (value?.nodeName) {
            // if the element is being set
            element[key] = value;
          } else if (isPojo(value)) {
            // if the element is being updated with pojo
            if (element[key]?.nodeName) {
              // if element exists
              processStateMutation(element[key], value, element);
            } else {
              // if element doesn't exist yet, queue state mutation
              // against it once promise is resolved
              const queue = element._n_?.queueManager.getQueue(key);
              const cb = (el) => {
                processStateMutation(el as NucleusElement, value, element);
                // run this callback only once
                queue.offResolved(cb);
              };
              queue.onResolved(cb);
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
