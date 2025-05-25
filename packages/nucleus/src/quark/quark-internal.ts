import hashObject from "object-hash";
import type { UtilFn } from "./types";
import { resolveVariable } from "./variables";
import { isNullish } from "../common";

export interface TQuarkElement extends HTMLElement {
  _q_: typeof QuarkInternal;
}

export const getQuarkInternal = (
  element?: HTMLElement
): InstanceType<typeof QuarkInternal> => {
  if (element) {
    if (!element._q_) {
      new QuarkInternal(element);
    }
    return element._q_;
  }
};

export class QuarkInternal {
  element: HTMLElement;
  loop: {
    item?: any;
    index?: any;
    hash?: any;
  } = {};
  instances: {
    [hash: string]: {
      modules: Record<string, any>;
      vars: Record<string, [string, any]>;
      attributes: Record<string, boolean>;
      listeners: Record<string, Array<UtilFn | undefined>>;
    };
  } = {};
  constructor(element: HTMLElement) {
    this.element = element;
    element._q_ = this;
  }
  getLoopItem() {
    return this.loop.item;
  }
  setLoopItem(value) {
    this.loop.item = value;
  }
  getLoopIndex() {
    return this.loop.index;
  }
  setLoopIndex(value) {
    this.loop.index = value;
  }
  getLoopHash() {
    return this.loop.hash;
  }
  setLoopHash(value) {
    this.loop.hash = value;
  }
  /*
    Certain properties need to be scoped to the quark instance, such as
    variables (two separate quark sheets should be able to set the same
    variable name on the same element without conflicts) and listeners.
    But some, such as attributes, should be shared and compared across
    quark instances.
    TBD: item/index iterations
    */
  getInstance(quarkHash) {
    if (!this.instances[quarkHash]) {
      this.instances[quarkHash] = {
        modules: {
          dfault: {},
        },
        vars: {},
        listeners: {},
        attributes: {},
      };
    }
    return this.instances[quarkHash];
  }
  // setVar only returns a non-undefined value if the value is defined and has changed
  setVar(quarkHash, varName, value) {
    const instance = this.getInstance(quarkHash);
    if (value === undefined) {
      // null will "define" the variable
      instance.vars[varName] = null;
      return null;
    }
    const isNewPrimitive =
      ["string", "number", "boolean"].includes(typeof value) || value === null;
    // This will skip hashing for primitives,
    // which can be compared directly
    if (isNewPrimitive) {
      if (instance.vars[varName] !== value) {
        instance.vars[varName] = value;
        return value;
      } else {
        return null;
      }
    } else {
      const existingHash = instance.vars[varName]?.[0];
      const newHash = hashObject(value);
      if (existingHash === newHash) {
        return null;
      } else {
        instance.vars[varName] = [newHash, value];
        return value;
      }
    }
  }
  getVar(quarkHash, varName) {
    const instance = this.getInstance(quarkHash);
    return Array.isArray(instance.vars[varName])
      ? instance.vars[varName]?.[1]
      : instance.vars[varName];
  }
  propertyHasBeenSet(
    quarkHash: string,
    type: "variable" | "listener" | "attribute",
    key: string,
    value?: string
  ) {
    const instance = this.getInstance(quarkHash);
    if (type === "variable") {
      return instance.vars[key] !== undefined;
    } else if (type === "listener") {
      return !!instance.listeners[key]; // ?.has?.(value);
    } else if (type === "attribute") {
      return !!instance.listeners[key];
      // if (element) {
      //   const instance = QuarkElement.getInstance(element, quarkHash);
      //   return !!instance.listeners[key];
      // } else {
      //   return false;
      // }
    }
  }

  setModule(quarkHash, moduleName = "dfault", value) {
    const instance = this.getInstance(quarkHash);
    instance.modules[moduleName] = value;
  }
  addModules(quarkHash, modules) {
    const instance = this.getInstance(quarkHash);
    instance.modules = {
      ...instance.modules,
      ...modules,
    };
  }
  setAttr(
    quarkHash: string,
    name: string,
    value: string | null | undefined | unknown | boolean
  ) {
    const instance = this.getInstance(quarkHash);
    const _val = typeof value === "boolean" ? (value ? "" : null) : value;
    const shouldRemove = isNullish(_val);
    const oldVal = this.element.getAttribute(name);
    // condition might be overkill since this is being done in caller setProp
    if (_val !== oldVal) {
      // console.log("setting attr", el, name, value, shouldRemove);
      this.element[shouldRemove ? "removeAttribute" : "setAttribute"](
        name,
        _val as string
      );
      instance.attributes[name] = true;
    }
  }
  getModule(quarkHash, moduleName = "dfault") {
    const instance = this.getInstance(quarkHash);
    return instance.modules[moduleName];
  }
  getModules(quarkHash) {
    const instance = this.getInstance(quarkHash);
    return instance.modules;
  }

  getListeners(quarkHash, eventType) {
    const instance = this.getInstance(quarkHash);
    if (!instance.listeners[eventType]) {
      instance.listeners[eventType] = [];
    }
    // TODO: global tracker to clean up listeners on Quark.unregister()
    // above: const GLOBAL_TRACKER = new Map<string, Map<HTMLElement, Set<UtilFn>>>()
    // if (!GLOBAL_TRACKER.has(hash)) {
    //   GLOBAL_TRACKER.set(hash, new Map());
    // }
    // const set = element.__quark_listeners__[hash][eventType];
    // if (!GLOBAL_TRACKER.get(hash)?.has(set)) {
    //   GLOBAL_TRACKER.get(hash)?.add(set);
    // }
    return instance.listeners[eventType];
  }
  setListeners(quarkHash, eventType, value) {
    const instance = this.getInstance(quarkHash);
    instance.listeners[eventType] = value;
  }

  removeAllListeners(quarkHash, eventType) {
    const listenerArray = this.getListeners(quarkHash, eventType);
    this.removeListeners(quarkHash, eventType, listenerArray);
    this.setListeners(quarkHash, eventType, []);
  }

  removeListeners(quarkHash, eventType, fnList: EventListener[]) {
    const listenerArray = this.getListeners(quarkHash, eventType);
    fnList.forEach((fn) => {
      if (fn) {
        this.element.removeEventListener(eventType, fn);
        listenerArray[listenerArray.indexOf(fn)] = undefined;
      }
    });
  }

  setOrderedListeners(quarkHash, eventType, fnList) {
    let listenerArray = this.getListeners(quarkHash, eventType);
    if (fnList.length !== listenerArray.length) {
      // remove all listeners
      this.removeAllListeners(quarkHash, eventType);
    }
    // need to get the listener array again since removeAllListeners sets new array
    listenerArray = this.getListeners(quarkHash, eventType);
    if (listenerArray.length === 0) {
      fnList.forEach((fn) => {
        if (fn) {
          this.element.addEventListener(eventType, fn);
        }
        listenerArray.push(fn);
      });
    } else {
      fnList.forEach((fn, index) => {
        if (fn) {
          const existingListener = listenerArray[index];
          const isSameListener = fn === existingListener;
          if (!isSameListener) {
            // if the function is different, remove the old listener and add the new one
            if (existingListener) {
              this.element.removeEventListener(eventType, existingListener);
            }
            if (fn) {
              this.element.addEventListener(eventType, fn);
            }
            listenerArray[index] = fn;
          }
        } else {
          // if the function is undefined, remove the listener
          this.element.removeEventListener(eventType, listenerArray[index]);
          listenerArray[index] = undefined;
        }
      });
    }
  }
}
