import {
  CommonLogger,
  execWhenReady,
  importDev,
  isPojo,
  tc,
  toArray,
  wait,
} from "../../common";
import CommonElement from "../common-element";
import { IGNORED_FUNC_VALUES, PROPS_TO_DEEP_MERGE } from "../constants";
import { InstructionMethods } from "../instruction-methods";
import type NucleusElement from "../nucleus-element";
import { NucleusError } from "../nucleus-error";
import type {
  BaseState,
  PropConfig,
  Effector,
  EffectorOptions,
  IgnoredStateValues,
  Obj,
} from "../types";

// START DEV UTILS - ONLY IMPORTED IN DEV MODE
let devUtils;
const p = importDev((m) => {
  devUtils = m;
});
if (p instanceof Promise) {
  await p;
}
// END DEV UTILS

export function effector<
  El extends NucleusElement,
  T extends Effector<any, any>,
  InputValidator extends (args: Parameters<T>) => false | unknown[],
  OutputValidator extends (args: Parameters<T>, s: BaseState<El>) => boolean
>(
  functionToWrap: T,
  {
    delayNextTask,
    validateInput,
    validateOutput,
  }: EffectorOptions<InputValidator, OutputValidator> = {}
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
  ): typeof delayNextTask extends true ? Promise<unknown> : unknown {
    const el: El = this;

    return execWhenReady(delayNextTask ? wait(0) : undefined, () => {
      let r;
      const exec = () => {
        const fullArgs = [el, ..._args];
        const args = !validateInput
          ? fullArgs
          : validateInput.call(el, fullArgs);
        if (Array.isArray(args)) {
          // if validateInput exists, ensure it returns true
          const returnedValues = toArray(functionToWrap.apply(el, args))
            .map((possibleState) => {
              if (
                possibleState &&
                (!validateOutput ||
                  validateOutput.call(el, args, possibleState))
              ) {
                // if validateOutput exists, ensure it returns true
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
          r = returnedValues.length < 2 ? returnedValues[0] : returnedValues;
        } else {
          r = undefined;
        }
      };
      if (el?._n_?.batch) {
        el._n_.batch(exec);
      } else {
        exec();
      }
      return r;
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

export const isChildPartialState = (val: unknown, propConfig: PropConfig) =>
  (propConfig.type === Element ||
    propConfig.type?.prototype instanceof Element) &&
  isPojo(val);

export const processInstruction = <El extends NucleusElement>(
  element: El,
  _instruction: IgnoredStateValues | Obj,
  _parent?: El,
  opts?: any
): void | unknown => {
  let returnValue;
  if (isPojo(_instruction)) {
    const instruction = _instruction as Obj;
    const nInternalInstance = element?._n_?.ctr ? element._n_ : undefined;

    devUtils?.logInstruction(element, instruction, opts);

    const invocations: any = {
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
    Object.entries(instruction).forEach(([key, value]) => {
      const isArray = Array.isArray(value);
      if (typeof key !== "string") {
        throw new NucleusError(
          `Cannot process instruction \`${key}\` on ${element.localName} - key must be a string.`
        );
      }
      if (key === "returns" && !_parent) {
        invocations.returns = () => (returnValue = value);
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
          invocations.events[mutationKey].push(() =>
            CommonElement[key].apply(element, value)
          );
        }
      } else if (typeof InstructionMethods[key] === "function") {
        if (!IGNORED_FUNC_VALUES.includes(value)) {
          if (!isArray) {
            throwCallError(element, key, value);
          }
          invocations.instructionMethods.push(() =>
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
            nInternalInstance?.ctr?.getPropConfig?.({
              prop: key,
            })?.type
        );
        if (
          typeof element[key] === "function" &&
          (!propType || propType === Function)
        ) {
          // This propType check is necessary. In the future, additions to the native element APIs may cause
          // conflicts with already-existing custom element property names, so this should favor the custom
          // element property over the native one in a conflict. E.g. if CE defines `boundingRect` as tokens,
          // but later on the native API defines `boundingRect` as a function, this check will favor the custom
          // element property over the native one.
          if (!IGNORED_FUNC_VALUES.includes(value)) {
            if (!isArray) {
              throwCallError(element, key, value);
            }
            invocations.functions.push(() => element[key](...value));
          }
        } else if (PROPS_TO_DEEP_MERGE.includes(key)) {
          try {
            invocations.props.other.push(() =>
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
        } else if (
          key === "renderRoot" ||
          propType === Element ||
          propType?.prototype instanceof Element
        ) {
          // recurse if element
          if (value?.nodeName) {
            // if the element is being set
            invocations.props.elements.push(() => (element[key] = value));
          } else if (value === null) {
            invocations.props.elements.push(() => (element[key] = null));
          } else if (isPojo(value)) {
            // if the element is being updated with pojo
            invocations.childStates.push(() => {
              if (!(element[key] instanceof Element)) {
                throw new NucleusError(
                  `Cannot set properties of \`${key}\` on element. Element must be set as a property first.`
                );
              }
              processInstruction(
                element[key] as NucleusElement,
                value,
                element,
                opts
              );
            });
          } else {
            throw new NucleusError(
              `Cannot set property \`${key}\` on ${element.localName} - value must be an element or an object.`
            );
          }
        } else if (key === "data") {
          invocations.props.data = () => (element[key] = value);
        } else {
          invocations.props.other.push(() => (element[key] = value));
        }
      }
    });

    const runInstructions = () => {
      invocations.returns();
      // remove should come before add
      invocations.events.remove.forEach((fn) => fn());
      invocations.events.add.forEach((fn) => fn());
      invocations.instructionMethods.forEach((fn) => fn());
      // elements should come before childStates
      invocations.props.elements.forEach((fn) => fn());
      invocations.childStates.forEach((fn) => fn());
      invocations.props.other.forEach((fn) => fn());
      // functions should likely come after elements and props
      // e.g. cancelRequest: [] or setCustomValidity: [] or submit: []
      // may want access to updated elements or props
      invocations.functions.forEach((fn) => fn());
      // data should come after props, since provision event will
      // be fired and listeners may expect updated props
      invocations.props.data();
    };

    devUtils?.logLockStart(element, opts);

    runInstructions();
    // fire events last, indicating that everything is done
    invocations.events.fire.forEach((fn) => fn());

    devUtils?.logLockEnd(element);
  }
  return returnValue;
};
