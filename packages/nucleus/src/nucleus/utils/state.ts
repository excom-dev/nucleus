import {
  isPojo,
  CommonLogger,
  tc,
  wait,
  toArray,
  execWhenReady,
} from "../../common";
import CommonElement, { getNamespace } from "../common-element";
import { IGNORED_FUNC_VALUES, PROPS_TO_DEEP_MERGE } from "../constants";
import { InstructionMethods } from "../instruction-methods";
import type NucleusElement from "../nucleus-element";
import { NucleusError } from "../nucleus-error";
import type {
  IgnoredStateValues,
  BaseState,
  BuiltPropConfig,
  Effector,
  Obj,
  ReturnState,
  EffectorOptions,
} from "../types";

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
export function bindEffector(fn, ctx) {
  const newFn = fn.bind(ctx);
  newFn._effectorSrc = fn._effectorSrc;
  return newFn;
}
export function formatPromiseEffectorArgs(stateName: string) {
  return (result: Record<string, unknown>) => [
    Object.fromEntries(
      Object.entries(result)
        .filter(([key]) => key.startsWith("promise:" + stateName + ":"))
        .map(([key, value]) => [key.replace(/(.*):/, ""), value])
    ),
  ];
}
export function effector<
  El extends NucleusElement,
  T extends Effector<unknown[], ReturnState<El>>,
  FormatArgs extends (...args: unknown[]) => unknown[],
  PreValidator extends (args: Parameters<T>) => boolean,
  PostValidator extends (args: Parameters<T>, s: BaseState<El>) => boolean
>(
  functionToWrap: T,
  {
    processAfterSyncHandlers,
    omitElementArg,
    formatArgs,
    preValidator,
    postValidator,
  }: EffectorOptions<FormatArgs, PreValidator, PostValidator> = {}
) {
  // @ts-ignore
  if (functionToWrap?._effectorSrc) {
    CommonLogger.warn(
      `Function \`${functionToWrap.name}\` is already an effector.`
    );
    return functionToWrap as unknown as typeof wrapper;
  }
  const wrapper = function (
    ..._args: Parameters<T>
  ): typeof processAfterSyncHandlers extends true ? Promise<unknown> : unknown {
    const el: El = this;

    return execWhenReady(processAfterSyncHandlers ? wait(0) : undefined, () => {
      const a = formatArgs ? formatArgs(..._args) : _args;
      const fullArgs = [el, ...a];
      const args = omitElementArg ? a : fullArgs;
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
                  const returnValue = processInstruction(
                    el,
                    possibleState,
                    undefined,
                    { trigger: functionToWrap }
                  );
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

const throwCallError = (element, fnName, value) => {
  const val = (value?.toString() ? value?.toString() : value?.constructor?.name)
    ?.replace?.(/\n/g, " ")
    ?.slice?.(0, 10);
  throw new NucleusError(
    `Cannot call function \`${fnName}\` on ${
      element.localName
    } - arguments must be an array. Received: ${
      val ? `\`${val}\`...` : "unknown"
    }`
  );
};

export const isChildPartialState = (
  val: unknown,
  propConfig: BuiltPropConfig
) => propConfig.type === "element" && isPojo(val);

export const processInstruction = <El extends NucleusElement>(
  element: El,
  _props: IgnoredStateValues | Obj,
  _parent?: El,
  opts?: any
): void | unknown => {
  let returnValue;
  if (isPojo(_props)) {
    const props = _props as Obj;
    const nInternalInstance = element?._n_?.subClass ? element._n_ : undefined;
    if (import.meta.env.VITE_NUCLEUS_DEBUG_STATE) {
      if (typeof element?.getAttribute("n-debug") === "string") {
        const internal = getNamespace(element);
        const trace = new Error().stack?.split("\n").slice(2).join("\n") || "";
        internal.debug.instructions.push({
          getTrace: () => trace,
          trigger: opts?.trigger,
          instruction: { ...props },
        });
      }
    }
    const instructions: any = {
      returns: () => {},
      events: {
        remove: [],
        add: [],
        fire: [],
      },
      instructionMethods: [],
      props: {
        elements: [],
        other: [],
        data: () => {},
      },
      childStates: [],
      functions: [],
    };
    Object.entries(props).forEach(([key, value]) => {
      const isArray = Array.isArray(value);
      if (typeof key !== "string") {
        throw new NucleusError(
          `Cannot set property \`${key}\` on ${element.localName} - key must be a string.`
        );
      }
      if (key === "returns" && !_parent) {
        instructions.returns = () => (returnValue = value);
      } else if (typeof CommonElement[key] === "function") {
        if (!IGNORED_FUNC_VALUES.includes(value)) {
          if (!isArray) {
            throwCallError(element, key, value);
          }
          const mutationKey =
            key.startsWith("emit") || key.startsWith("broadcast")
              ? "fire"
              : key.startsWith("remove")
              ? "remove"
              : "add";
          instructions.events[mutationKey].push(() =>
            CommonElement[key].apply(element, value)
          );
        }
      } else if (typeof InstructionMethods[key] === "function") {
        if (!IGNORED_FUNC_VALUES.includes(value)) {
          if (!isArray) {
            throwCallError(element, key, value);
          }
          instructions.instructionMethods.push(() =>
            InstructionMethods[key].apply(element, value)
          );
        }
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
          () =>
            nInternalInstance?.subClass?.getPropConfig?.({ prop: key })?.type
        );
        if (
          typeof element[key] === "function" &&
          [undefined, "effector"].includes(propType)
        ) {
          // This propType check is necessary. In the future, additions to the native element APIs may cause
          // conflicts with already-existing custom element property names, so this should favor the custom
          // element property over the native one in a conflict.
          if (!IGNORED_FUNC_VALUES.includes(value)) {
            if (!isArray) {
              throwCallError(element, key, value);
            }
            instructions.functions.push(() => element[key](...value));
          }
        } else if (PROPS_TO_DEEP_MERGE.includes(key)) {
          try {
            instructions.props.other.push(() =>
              Object.assign(element[key], value)
            );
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
            instructions.props.elements.push(() => (element[key] = value));
          } else if (value === null) {
            instructions.props.elements.push(() => (element[key] = null));
          } else if (isPojo(value)) {
            // if the element is being updated with pojo
            // regardless if el exists, queue state mutation
            instructions.childStates.push(() => {
              nInternalInstance?.queueManager
                .getQueue(key)
                .onceResolved((queueState) => {
                  // `onceResolved` will run this callback only once, then remove from queue
                  processInstruction(
                    queueState.value as NucleusElement,
                    value,
                    element,
                    opts
                  );
                });
            });
          } else {
            throw new NucleusError(
              `Cannot set property \`${key}\` on ${element.localName} - value must be an element or an object.`
            );
          }
        } else if (key === "data") {
          instructions.props.data = () => (element[key] = value);
        } else {
          instructions.props.other.push(() => (element[key] = value));
        }
      }
    });

    const runInstructions = () => {
      instructions.returns();
      // remove should come before add
      instructions.events.remove.forEach((fn) => fn());
      instructions.events.add.forEach((fn) => fn());
      instructions.instructionMethods.forEach((fn) => fn());
      // elements should come before childStates
      instructions.props.elements.forEach((fn) => fn());
      instructions.childStates.forEach((fn) => fn());
      instructions.props.other.forEach((fn) => fn());
      // functions should likely come after elements and props
      // e.g. cancelRequest: [] or setCustomValidity: [] or submit: []
      // may want access to updated elements or props
      instructions.functions.forEach((fn) => fn());
      // data should come after props, since provision event will
      // be fired and listeners may expect updated props
      instructions.props.data();
      // fire events last, indicating that everything is done
      instructions.events.fire.forEach((fn) => fn());
    };
    if (nInternalInstance) {
      // two potential problems: promises get resolved sync (without respecting the lock)
      // and functions are delayed
      const x = Math.random().toString().slice(2, 6);
      if (element.hasAttribute("n-debug")) {
        const bm = nInternalInstance.batchManager;
        console.log(
          Array(bm.lockLevel + 1).join("|  ") + x + " locking here",
          bm.handlers.find(
            (entries) => entries[1]?._effectorSrc === opts?.trigger
          )?.[0],
          [opts?.trigger],
          props,
          [bm.queuedHandlers.map((h) => h[0].join(" + "))],
          bm.notifs
        );
      }
      nInternalInstance.batch(runInstructions);
      if (element.hasAttribute("n-debug")) {
        const bm = nInternalInstance.batchManager;
        console.log(
          Array(bm.lockLevel + 1).join("|  ") + x + " unlocking here",
          bm.queuedHandlers.length
        );
      }
    } else {
      runInstructions();
    }
  }
  return returnValue;
};
