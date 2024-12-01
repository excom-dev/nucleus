import { CommonElement } from "./common-element";
import type { Nucleus } from "./nucleus";
import { PROPS_TO_DEEP_MERGE } from "./nucleus-constants";
import { NucleusError } from "./nucleus-error";
import type {
  Config,
  EventCbsObj,
  FunctionalMutator,
  LifecycleCb,
  LifecycleCbs,
  PossibleSubState,
  PropCb,
  PropCbsObj,
  SubState,
} from "./nucleus-types";
import { isPojo, tc } from "../common";

export const invokeLifecycleHandlers = async <CustomElement extends Nucleus>({
  handlers,
  args,
  validator,
}: {
  handlers: Function[];
  args: [CustomElement, ...any];
  validator?: (mutation: any) => boolean;
}) => {
  for (const fn of handlers) {
    const result = fn.apply(null, args);
    const stateMutation = (
      result?.constructor.name === "Promise" ? await result : result
    ) as PossibleSubState<CustomElement>;
    const mutations = Array.isArray(stateMutation)
      ? stateMutation
      : [stateMutation];
    for (const _mutation of mutations) {
      const mutation = _mutation instanceof Promise ? await _mutation : _mutation;
      if (mutation && typeof mutation === "object") {
        if (validator instanceof Function) {
          if (validator(mutation)) {
            processStateMutation(args[0], mutation);
          }
        } else {
          processStateMutation(args[0], mutation);
        }
      }
    }
  }
};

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

export const splicePropCallback = <El extends Nucleus>(
  arr: any[],
  fn: LifecycleCb<El> | PropCb<El>
) => {
  const index = arr.indexOf(fn);
  if (index !== -1) {
    arr.splice(index, 1);
  }
};

export const removePropCallback = <El extends Nucleus>(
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

export function functionalMutator<
  El extends Nucleus,
  T extends FunctionalMutator<El>,
  PreV extends (args: Parameters<T>) => boolean,
  PostV extends (args: Parameters<T>, s: PossibleSubState<El>) => boolean
>(
  el: El,
  functionToWrap: T,
  {
    captureSrc = false,
    preValidator = null,
    postValidator = null,
  }: { captureSrc: boolean; preValidator: PreV; postValidator: PostV } = {
    captureSrc: false,
    preValidator: null,
    postValidator: null,
  }
) {
  const wrapper = async function (...args: Parameters<T>) {
    if (!preValidator || preValidator(args)) {
      const returnedMutation = functionToWrap.apply(el, args);
      const stateMutation = (
        returnedMutation instanceof Promise
          ? await returnedMutation
          : returnedMutation
      ) as PossibleSubState<El>;
      if (!postValidator || postValidator(args, stateMutation)) {
        if (stateMutation) {
          processStateMutation(el, stateMutation);
        }
      }
    }
  };
  // TODO also set src reference for named, non-effector functions?... and compare in common element?
  if (captureSrc) {
    wrapper._effectorSrc = functionToWrap.toString();
  }
  wrapper._effector = true;
  return wrapper;
}
export const processStateMutation = <El extends Nucleus>(
  element: El,
  obj: PossibleSubState<El>,
  _parent?: El
): void => {
  if (isPojo(obj)) {
    const props = obj as SubState<El>;
    Object.entries(props).forEach(([_k, value]) => {
      const key = _k as keyof SubState<El>;
      if (typeof key !== "string") {
        throw new NucleusError(
          `Returned prop "${key?.toString()}" must be a string to be set on element ${
            element.localName
          }.`
        );
      }
      if (typeof CommonElement[key] === "function") {
        if (["addListener", "addListeners", "toggleListeners"].includes(key)) {
          CommonElement[key].apply(
            element,
            _parent ? [...value, { _parent }] : value
          );
        } else {
          CommonElement[key].apply(element, value);
        }
      } else {
        if (!(key in element)) {
          throw new NucleusError(
            `Returned prop "${key}" is not defined on element \`${element.localName}.\``
          );
        }
        const propType = tc(
          () =>
            (element.constructor as typeof Nucleus)?._n_?.getPropConfig?.(key)
              ?.type
        );
        // set listener property, e.g. element.onclick = () => {}
        if (
          !key.startsWith("on") &&
          propType === "function" &&
          typeof value === "function"
        ) {
          element[key] = functionalMutator(element, value);
        } else if (
          key.startsWith("on") &&
          (typeof value === "function" || value === null)
        ) {
          element[key] = value;
          // call function
        } else if (typeof element[key] === "function") {
          if (Array.isArray(value)) {
            element[key](...value);
          } else {
            // ignore
          }
          // set property
        } else if (key === "style") {
          if (isPojo(value)) {
            Object.entries(value).forEach(([k, v]) =>
              (element[key] as CSSStyleDeclaration).setProperty(k, v)
            );
          }
        } else if (PROPS_TO_DEEP_MERGE.includes(key)) {
          Object.assign(element[key], value);
          // recurse if element
        } else if (key === "mirror" || propType === "element") {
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
              // if not
              element._n_?.promises[promiseKey].promise?.then((el) => {
                processStateMutation(el, value, element);
              });
            }
          }
        } else {
          element[key] = value;
        }
      }
    });
  }
};

export const cloneCbStruct = <El extends Nucleus>(
  o: PropCbsObj<El> | LifecycleCbs<El> | EventCbsObj<El>
) => {
  if (Array.isArray(o)) {
    return [...o];
  } else {
    const clone: PropCbsObj<El> = {};
    Object.entries(o).forEach(([key, value]) => {
      clone[key] = [...value];
    });
    return clone;
  }
};
