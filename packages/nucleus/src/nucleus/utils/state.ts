import { isPojo, tc, wait } from "../../common";
import { CommonElement } from "../common-element";
import { getNamespace } from "../utils";
import { PROPS_TO_DEEP_MERGE } from "../constants";
import type NucleusElement from "../nucleus-element";
import { NucleusError } from "../nucleus-error";
import type {
  AllowFalsyState,
  AnyFunction,
  BaseState,
  Effector,
  Obj,
  BuiltPropConfig,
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

export const isChildPartialState = (val: unknown, propConfig: BuiltPropConfig) =>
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
          const promiseKey =
            key === "renderRoot" ? "renderRoot" : "element_" + key;
          if (value?.nodeName) {
            // if the element is being set
            element[key] = value;
            element._n_?.syncQueues?.resolveQueue(promiseKey, value);
          } else if (isPojo(value)) {
            // if the element is being updated with pojo
            if (element[key]?.nodeName) {
              // if element exists
              processStateMutation(element[key], value, element);
            } else {
              // if element doesn't exist yet, queue state mutation
              // against it once promise is resolved
              element._n_?.syncQueues.enqueueCallback(promiseKey, (el) => {
                processStateMutation(el as NucleusElement, value, element);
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
