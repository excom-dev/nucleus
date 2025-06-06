import { isPojo, tc, wait } from "../../common";
import CommonElement, { getNamespace } from "../common-element";
import { PROPS_TO_DEEP_MERGE } from "../constants";
import type NucleusElement from "../nucleus-element";
import { NucleusError } from "../nucleus-error";
import type {
  AllowFalsyState,
  BaseState,
  BuiltPropConfig,
  Effector,
  Obj,
  ReturnState,
} from "../types";

export const execWhenReady = (valOrPromise, cb) => {
  if (valOrPromise instanceof Promise) {
    return valOrPromise.then((a) => cb(a));
  } else {
    return cb(valOrPromise);
  }
};

const toArray = (val) => (Array.isArray(val) ? val : [val]);
export const parallelize = (
  _values: unknown | Array<unknown | Promise<unknown>>
): Array<unknown> | Promise<Array<unknown>> => {
  const values = toArray(_values);
  const isSync = values.every((val) => !(val instanceof Promise));
  if (isSync) {
    return values;
  } else {
    return Promise.all(values);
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
    ..._args: Parameters<T>
  ): typeof processAfterSyncHandlers extends true ? Promise<unknown> : unknown {
    const el: El = this;

    return execWhenReady(processAfterSyncHandlers ? wait(0) : undefined, () => {
      const fullArgs = [el, ..._args];
      const args = omitElementArg ? _args : fullArgs;
      if (!preValidator || preValidator.call(el, fullArgs)) {
        // if preValidator exists, ensure it returns true
        return execWhenReady(functionToWrap.apply(el, args), (fnReturnValue) =>
          execWhenReady(parallelize(fnReturnValue), (possibleState) => {
            const returnedValues = possibleState
              .map((possibleState) => {
                if (
                  possibleState &&
                  (!postValidator ||
                    postValidator.call(el, fullArgs, possibleState))
                ) {
                  // if postValidator exists, ensure it returns true
                  const returnValue = processStateMutation(el, possibleState);
                  // return a "meta" object, instructing nucleus what to do with
                  // the result of each state mutation
                  return {
                    value: returnValue,
                    returnsKeyExists: "returns" in possibleState,
                  };
                }
              })
              .filter((r) => r?.returnsKeyExists)
              .reduce((acc, { value }) => [...acc, value], []);
            // will return undefined for 0, the value for 1, and an array for 2 or more
            return returnedValues.length < 2
              ? returnedValues[0]
              : returnedValues;
          })
        );
      } else {
        return undefined;
      }
    });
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
              `Cannot call function \`${key}\` on ${
                element.localName
              } - arguments must be an array. Received: ${JSON.stringify(
                value
              )}`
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
  return returnValue;
};
