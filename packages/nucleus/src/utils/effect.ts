import { CommonElement } from "../common-element";
import type { IgnoredEffectorResult } from "../constants";
import { IGNORED_FUNC_VALUES, PROPS_TO_DEEP_MERGE } from "../constants";
import { publicize } from "../devtools-hook";
import type { NucleusElement as TNucleusElement } from "../nucleus-element";
import { NucleusError } from "../nucleus-error";
import type { AnyFunction, EffectorOptions, Obj, PropConfig } from "../types";
import { UIKitLogger } from "@excom-dev/uikit-logger";
import {
  execWhenReady,
  isPojo,
  tc,
  toArray,
  wait,
} from "@excom-dev/uikit-utils";

// END DEV UTILS

type _EffectorFn = AnyFunction & { _effectorSrc?: AnyFunction };
export function effector<
  // `El` is too expensive to type here (should extend NucleusElement)
  El,
  // `T` is too expensive to type here (should extend Effector<any, any>)
  T extends _EffectorFn,
  InputValidator extends (args: Parameters<T>) => false | unknown[],
  // `s` is too expensive to type here (should extend BaseEffect<El>)
  OutputValidator extends (args: Parameters<T>, s: unknown) => boolean,
>(
  functionToWrap: T,
  {
    delayNextTask,
    validateInput,
    validateOutput,
  }: EffectorOptions<InputValidator, OutputValidator> = {}
) {
  if (functionToWrap?._effectorSrc) {
    UIKitLogger.warn(
      `Function \`${functionToWrap.name}\` is already an effector.`
    );
    return functionToWrap as unknown as typeof wrapper;
  }
  const wrapper = function (
    ..._args: Parameters<T>
  ): typeof delayNextTask extends true ? Promise<unknown> : unknown {
    const el: El = this instanceof WeakRef ? this.deref() : this;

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
            .map((effectorResult) => {
              if (
                effectorResult &&
                (!validateOutput ||
                  validateOutput.call(el, args, effectorResult))
              ) {
                // if validateOutput exists, ensure it returns true
                const returnValue = processEffectorResult(
                  el,
                  effectorResult,
                  undefined,
                  { trigger: functionToWrap }
                );
                // return a "meta" object, instructing nucleus what to do with
                // the result of each state mutation
                return {
                  value: returnValue,
                  returnsKeyExists: "returns" in effectorResult,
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
      try {
        // @ts-ignore
        if (el?._n_?.batch) {
          (el as unknown as TNucleusElement)?._n_.batch(exec);
        } else {
          exec();
        }
      } catch (error) {
        if (el) {
          const err = error as { message?: string; name?: string } | null;
          publicize(["nucleus", "error"], {
            weakElement: new WeakRef(el as unknown as Element),
            tag: (el as unknown as Element).localName,
            errorMessage: err?.message ? String(err.message) : String(error),
            errorName: err?.name ? String(err.name) : undefined,
          });
        }
        // if error lifecycle handler, notify, else throw
        if (
          // @ts-ignore
          el?._n_?.ctr?.runtimeConfig?.lifecycles?.error?.length > 0
        ) {
          (el as unknown as TNucleusElement)?._n_.batchManager.notify(
            "message:error",
            error
          );
        } else {
          throw error;
        }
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

export const isChildEffect = (val: unknown, propConfig: PropConfig) =>
  (propConfig.type === Element ||
    propConfig.type?.prototype instanceof Element) &&
  isPojo(val);

const effectLockDepth = new WeakMap<object, number>();

export const processEffectorResult = (
  // skipping type for element (should extend NucleusElement) - expensive
  element: any,
  _effectorResult: IgnoredEffectorResult | Obj,
  // skipping type for _parent (should extend NucleusElement) - expensive
  _parent?: any,
  opts?: any
): void | unknown => {
  let returnValue;
  if (isPojo(_effectorResult)) {
    const effect = _effectorResult as Obj;
    const nInternalInstance = element?._n_?.ctr ? element._n_ : undefined;

    const tasks: any = {
      returns: () => {},
      events: {
        remove: [],
        add: [],
        fire: [],
      },
      props: {
        elements: [],
        other: [],
        data: () => {},
      },
      childEffects: [],
      functions: [],
    };
    Object.entries(effect).forEach(([key, value]) => {
      const isArray = Array.isArray(value);
      if (typeof key !== "string") {
        throw new NucleusError(
          `Cannot process effect \`${key}\` on ${element.localName} - key must be a string.`
        );
      }
      if (key === "returns" && !_parent) {
        tasks.returns = () => (returnValue = value);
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
          tasks.events[mutationKey].push(() =>
            CommonElement[key].apply(element, value)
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

        // this is stored in variable because it will likely call a getter
        const elementProp = element[key];
        if (
          typeof elementProp === "function" &&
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
            tasks.functions.push(() => elementProp.call(element, ...value));
          }
        } else if (PROPS_TO_DEEP_MERGE.includes(key)) {
          try {
            tasks.props.other.push(() => Object.assign(elementProp, value));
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
            tasks.props.elements.push(() => (element[key] = value));
          } else if (value === null) {
            tasks.props.elements.push(() => (element[key] = null));
          } else if (isPojo(value)) {
            // if the element is being updated with pojo
            tasks.childEffects.push(() => {
              if (!(elementProp instanceof Element)) {
                throw new NucleusError(
                  `Cannot set properties of \`${key}\` on element. Element must be set as a property first.`
                );
              }
              processEffectorResult(
                elementProp as TNucleusElement,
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
          tasks.props.data = () => (element[key] = value);
        } else {
          tasks.props.other.push(() => (element[key] = value));
        }
      }
    });

    const execEffect = () => {
      tasks.returns();
      // remove should come before add
      tasks.events.remove.forEach((fn) => fn());
      tasks.events.add.forEach((fn) => fn());
      // elements should come before childEffects
      tasks.props.elements.forEach((fn) => fn());
      tasks.childEffects.forEach((fn) => fn());
      tasks.props.other.forEach((fn) => fn());
      // functions should likely come after elements and props
      // e.g. cancelRequest: [] or setCustomValidity: [] or submit: []
      // may want access to updated elements or props
      tasks.functions.forEach((fn) => fn());
      // data should come after props, since provision event will
      // be fired and listeners may expect updated props
      tasks.props.data();
    };

    const bm = nInternalInstance?.batchManager;
    const lockDepth = (effectLockDepth.get(element) ?? 0) + 1;
    effectLockDepth.set(element, lockDepth);
    publicize(["nucleus", "effect"], {
      weakElement: new WeakRef(element as Element),
      tag: element.localName,
      signature: opts?.trigger?._logSignature ?? null,
      effect,
      lockDepth,
      oldProps: bm?.notifs,
      newProps: bm
        ? Object.fromEntries(
            Object.entries(bm.notifs).map(([key]) => [key, element[key]])
          )
        : undefined,
    });

    try {
      execEffect();
      // fire events last, indicating that everything is done
      tasks.events.fire.forEach((fn) => fn());
    } finally {
      effectLockDepth.set(element, lockDepth - 1);
    }
  }
  return returnValue;
};

export const setDebugLifecycleSignature = (
  fn: AnyFunction,
  lifecycleName: string,
  nameArray: string[]
) => {
  // Mirror the call-site syntax: a single name is registered as a bare
  // string (`onPropSet("label")`), multiple names as an array
  // (`onPropSet(["a", "b"])`).
  const quoted = nameArray.map((name) => `"${name}"`).join(", ");
  const args = nameArray.length === 1 ? quoted : `[${quoted}]`;
  (fn as AnyFunction & { _logSignature?: string })._logSignature = `on${
    lifecycleName.charAt(0).toUpperCase() + lifecycleName.slice(1)
  }(${args})`;
};

export const setDebugMethodSignature = (
  fn: AnyFunction,
  methodName: string
) => {
  (fn as AnyFunction & { _logSignature?: string })._logSignature =
    `${methodName}(...)`;
};
