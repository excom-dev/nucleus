import hashObject from "object-hash";
import type { UtilFn, QuarkOptions } from "./types";
import { resolveVariable } from "./variables";
import { isNullish } from "../common";

export interface TQuarkElement extends HTMLElement {
  _q_: {
    loop: {
      item: any;
      index: any;
      hash: any;
    };
    instances: {
      [hash: string]: {
        modules: Record<string, any>;
        vars: Record<string, [string, any]>;
        attributes: Record<string, boolean>;
        listeners: Record<string, Set<UtilFn>>;
        item: any;
        index: any;
        hash: any;
      };
    };
  };
}

export const initQuarkNamespace = (
  element: HTMLElement,
  quarkHash?: string
) => {
  if (!element._q_) {
    element._q_ = {
      loop: {},
      instances: {},
    };
  }
  if (quarkHash && !element._q_.instances[quarkHash]) {
    element._q_.instances[quarkHash] = {
      modules: {
        dfault: {},
      },
      vars: {},
      listeners: {},
      attributes: {},
    };
  }
};

export const QuarkElement = {
  getLoopItem(element) {
    if (element) {
      initQuarkNamespace(element);
      return element._q_.loop.item;
    }
  },
  setLoopItem(element, value) {
    if (element) {
      initQuarkNamespace(element);
      element._q_.loop.item = value;
    }
  },
  getLoopIndex(element) {
    if (element) {
      initQuarkNamespace(element);
      return element._q_.loop.index;
    }
  },
  setLoopIndex(element, value) {
    if (element) {
      initQuarkNamespace(element);
      element._q_.loop.index = value;
    }
  },
  getLoopHash(element) {
    if (element) {
      initQuarkNamespace(element);
      return element._q_.loop.hash;
    }
  },
  setLoopHash(element, value) {
    if (element) {
      initQuarkNamespace(element);
      element._q_.loop.hash = value;
    }
  },
  /*
    Certain properties need to be scoped to the quark instance, such as
    variables (two separate quark sheets should be able to set the same
    variable name on the same element without conflicts) and listeners.
    But some, such as attributes, should be shared and compared across
    quark instances.
    TBD: item/index iterations
    */
  getInstance(element, quarkHash) {
    if (element) {
      initQuarkNamespace(element, quarkHash);
      return element._q_.instances[quarkHash];
    }
  },
  // setVar only returns a non-undefined value if the value is defined and has changed
  setVar(element, quarkHash, varName, value) {
    if (element) {
      const instance = QuarkElement.getInstance(element, quarkHash);
      if (value === undefined) {
        // null will "define" the variable
        instance.vars[varName] = null;
        return null;
      }
      const isNewPrimitive =
        ["string", "number", "boolean"].includes(typeof value) ||
        value === null;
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
    } else {
      return null;
    }
  },
  getVar(element, quarkHash, varName) {
    if (element) {
      const instance = QuarkElement.getInstance(element, quarkHash);
      return Array.isArray(instance.vars[varName])
        ? instance.vars[varName]?.[1]
        : instance.vars[varName];
    }
  },
  propertyHasBeenSet(
    element: HTMLElement,
    quarkHash: string,
    type: "variable" | "listener" | "attribute",
    key: string,
    value?: string
  ) {
    const instance = QuarkElement.getInstance(element, quarkHash);
    if (type === "variable") {
      if (element) {
        return instance.vars[key] !== undefined;
      } else {
        return false;
      }
    } else if (type === "listener") {
      if (element) {
        return !!instance.listeners[key]; // ?.has?.(value);
      } else {
        return false;
      }
    } else if (type === "attribute") {
      return !!instance.listeners[key];
      // if (element) {
      //   const instance = QuarkElement.getInstance(element, quarkHash);
      //   return !!instance.listeners[key];
      // } else {
      //   return false;
      // }
    }
  },

  setModule(element, quarkHash, moduleName = "dfault", value) {
    if (element) {
      const instance = QuarkElement.getInstance(element, quarkHash);
      instance.modules[moduleName] = value;
    }
  },
  addModules(element, quarkHash, modules) {
    if (element) {
      const instance = QuarkElement.getInstance(element, quarkHash);
      instance.modules = {
        ...instance.modules,
        ...modules,
      };
    }
  },
  setAttr(
    element: HTMLElement,
    quarkHash: string,
    name: string,
    value: string | null | undefined | unknown | boolean
  ) {
    const instance = QuarkElement.getInstance(element, quarkHash);
    const _val = typeof value === "boolean" ? (value ? "" : null) : value;
    const shouldRemove = isNullish(_val);
    const oldVal = element.getAttribute(name);
    // condition might be overkill since this is being done in caller setProp
    if (_val !== oldVal) {
      // console.log("setting attr", el, name, value, shouldRemove);
      element[shouldRemove ? "removeAttribute" : "setAttribute"](
        name,
        _val as string
      );
      instance.attributes[name] = true;
    }
  },
  getModule(element, quarkHash, moduleName = "dfault") {
    if (element) {
      const instance = QuarkElement.getInstance(element, quarkHash);
      return instance.modules[moduleName];
    }
  },
  getModules(element, quarkHash) {
    if (element) {
      const instance = QuarkElement.getInstance(element, quarkHash);
      return instance.modules;
    }
  },

  getListenerSet(element, quarkHash, eventType) {
    if (element) {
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
    }
  },
  removeListener(element, quarkHash, eventType, fn) {
    if (element) {
      const set = QuarkElement.getListenerSet(element, quarkHash, eventType);
      set.delete(fn);
      element.removeEventListener(eventType, fn);
    }
  },

  addListener(element, quarkHash, eventType, fn) {
    if (element) {
      const set = QuarkElement.getListenerSet(element, quarkHash, eventType);
      set.add(fn);
      element.addEventListener(eventType, fn);
    }
  },

  // TODO: do we need to periodically check if elments are still
  // in the DOM and if not, call this to prevent memory leaks?
  removeAllListeners(element, quarkHash, eventType) {
    if (element) {
      const set = QuarkElement.getListenerSet(element, quarkHash, eventType);
      Array.from(set).forEach((fn) =>
        QuarkElement.removeListener(element, quarkHash, eventType, fn)
      );
    }
  },

  addAllListeners(element, quarkHash, eventType, fnList, options) {
    if (element) {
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
    }
  },

  setListener(element, quarkHash, eventType, fnList, options) {
    if (element) {
      if (fnList === null) {
        // remove all listeners
        QuarkElement.removeAllListeners(element, quarkHash, eventType);
      } else {
        QuarkElement.addAllListeners(
          element,
          quarkHash,
          eventType,
          fnList,
          options
        );
      }
    }
  },
};
