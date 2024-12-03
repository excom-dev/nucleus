import { CommonElement } from "./common-element";
import { PROPS_TO_DEEP_MERGE } from "./nucleus-constants";
import { NucleusError } from "./nucleus-error";
import type {
  Config,
  EventCbsObj,
  EventDefaultCbsObj,
  FunctionalMutator,
  LifecycleCb,
  LifecycleCbs,
  SyncReturnState,
  PropCb,
  PropCbsObj,
  SubState,
  EventCb
} from "./nucleus-types";
import { isPojo, tc } from "../common";
import type NucleusElement from "./nucleus-element";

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

export const splicePropCallback = <El extends NucleusElement>(
  arr: any[],
  fn: LifecycleCb<El> | PropCb<El>
) => {
  const index = arr.indexOf(fn);
  if (index !== -1) {
    arr.splice(index, 1);
  }
};

export const removePropCallback = <El extends NucleusElement>(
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

export const invokeLifecycleHandlers = async <
  CustomElement extends NucleusElement
>({
  element,
  handlers,
  args,
  validator,
}: {
  element: CustomElement;
  handlers: Function[];
  args: any[];
  validator?: (mutation: any, args: any[]) => boolean;
}) => {
  for (const fn of handlers) {
    const result = fn.apply(element, args);
    const stateMutation = (
      result?.constructor.name === "Promise" ? await result : result
    ) as SyncReturnState<CustomElement>;
    const mutations = Array.isArray(stateMutation)
      ? stateMutation
      : [stateMutation];
    for (const _mutation of mutations) {
      const mutation =
        _mutation instanceof Promise ? await _mutation : _mutation;
      if (mutation && typeof mutation === "object") {
        if (!validator || validator.call(element, mutation, args)) {
          processStateMutation(element, mutation);
        }
      }
    }
  }
};

export function functionalMutator<
  El extends NucleusElement,
  T extends FunctionalMutator<El> | EventCb<El>,
  PreV extends (args: Parameters<T>) => boolean,
  PostV extends (s: SyncReturnState<El>, args: Parameters<T>) => boolean
>(
  el: El,
  functionToWrap: T,
  {
    captureSrc = false,
    preValidator = null,
    postValidator = null,
  }: { captureSrc?: boolean; preValidator?: PreV; postValidator?: PostV } = {
    captureSrc: false,
    preValidator: null,
    postValidator: null,
  }
) {
  const wrapper = async function (...args: Parameters<T>) {
    if (!preValidator || preValidator.call(el, args)) {
      invokeLifecycleHandlers({
        element: el,
        handlers: [functionToWrap],
        args,
        validator: postValidator,
      });
    }
  };
  // TODO also set src reference for named, non-effector functions?... and compare in common element?
  if (captureSrc) {
    wrapper._effectorSrc = functionToWrap.toString();
  }
  wrapper._effector = true;
  return wrapper;
}
export const processStateMutation = <El extends NucleusElement>(
  element: El,
  props: Record<string, any>,
  _parent?: El
): void => {
  if (isPojo(props)) {
    Object.entries(props).forEach(([key, value]) => {
      if (typeof key !== "string") {
        throw new NucleusError(
          `Returned prop "${key}" must be a string to be set on element ${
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
            element?._n_?.subClass?.getPropConfig?.(key)?.type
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
              (element[key] as CSSStyleDeclaration).setProperty(k, v.toString())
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

export const cloneCbStruct = <El extends NucleusElement>(
  o: PropCbsObj<El> | LifecycleCbs<El> | EventCbsObj<El> | EventDefaultCbsObj<El>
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
