import hashObject from "object-hash";
import type { UtilFn, QuarkOptions } from "./types";
import { resolveVariable } from "./variables";

const initQuarkNamespace = (element: HTMLElement, quarkHash: string) => {
  if (!element._q_) {
    element._q_ = {};
  }
  if (!element._q_[quarkHash]) {
    element._q_[quarkHash] = {
      modules: {
        default: {}
      },
      vars: {},
      listeners: {},
      item: {},
      index: {},
      hash: {},
    };
  }
};

export const QuarkElement = {
  /*
    Certain properties need to be scoped to the quark instance, such as
    variables (two separate quark sheets should be able to set the same
    variable name on the same element without conflicts) and listeners.
    But some, such as attributes, should be shared and compared across
    quark instances.
    TBD: item/index iterations
    */
  getInstance(element, quarkHash) {
    initQuarkNamespace(element, quarkHash);
    return element._q_[quarkHash];
  },
  setVar(element, quarkHash, varName, value) {
    const instance = QuarkElement.getInstance(element, quarkHash);
    if (value === undefined) {
      return undefined;
    }
    const existingHash = instance.vars[varName]?.[0];
    const newHash = hashObject(value);
    if (existingHash === newHash) {
      return undefined;
    } else {
      instance.vars[varName] = [newHash, value];
      return value;
    }
  },
  getVar(element, quarkHash, varName) {
    const instance = QuarkElement.getInstance(element, quarkHash);
    return instance.vars[varName]?.[1];
  },

  setModule(element, quarkHash, moduleName = "default", value) {
    const instance = QuarkElement.getInstance(element, quarkHash);
    instance.modules[moduleName] = value;
  },
  getModule(element, quarkHash, moduleName = "default") {
    const instance = QuarkElement.getInstance(element, quarkHash);
    return instance.modules[moduleName];
  },




  getListenerSet(element, quarkHash, eventType) {
    const instance = QuarkElement.getInstance(element, quarkHash);
    if (!instance.listeners[eventType]) {
      instance.listeners[eventType] = new Set();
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
  },
  removeListener(element, quarkHash, eventType, fn) {
    const set = QuarkElement.getListenerSet(element, quarkHash, eventType);
    set.delete(fn);
    element.removeEventListener(eventType, fn);
  },

  addListener(element, quarkHash, eventType, fn) {
    const set = QuarkElement.getListenerSet(element, quarkHash, eventType);
    set.add(fn);
    element.addEventListener(eventType, fn);
  },

  // TODO: do we need to periodically check if elments are still
  // in the DOM and if not, call this to prevent memory leaks?
  removeAllListeners(element, quarkHash, eventType) {
    const set = QuarkElement.getListenerSet(element, quarkHash, eventType);
    Array.from(set).forEach((fn) =>
      QuarkElement.removeListener(element, quarkHash, eventType, fn)
    );
  },

  addAllListeners(element, quarkHash, eventType, fnList, options) {
    const set = QuarkElement.getListenerSet(element, quarkHash, eventType);
    fnList.split(",").forEach((_fn) => {
      const fnName = _fn.trim();
      const shouldRemove = fnName.startsWith("-");
      const name = fnName.replace(/[-]/g, "");
      const fn = resolveVariable({ element, variable: name, options });
      if (set.has(fn) && shouldRemove) {
        QuarkElement.removeListener(element, quarkHash, eventType, fn);
      } else if (fn && !set.has(fn) && !shouldRemove) {
        QuarkElement.addListener(element, quarkHash, eventType, fn);
      }
    });
  },

  setListener(element, quarkHash, eventType, fnList, options) {
    if (fnList === null) {
      // remove all listeners
      QuarkElement.removeAllListeners(element, quarkHash, eventType);
    } else {
      QuarkElement.addAllListeners(element, quarkHash, eventType, fnList, options);
    }
  },
};
