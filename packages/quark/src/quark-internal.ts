import { hashObject } from "@excom-dev/hash-object";
import { isNullish } from "@excom-dev/uikit-utils";
import type { UtilFn } from "./types";
import { deref, QuarkLogger } from "./utils";

export interface TQuarkElement extends HTMLElement {
  _q_: QuarkInternal;
}

export const getQuarkInternal = (_el): InstanceType<typeof QuarkInternal> => {
  let element = deref(_el);
  if (element) {
    if (!element._q_) {
      new QuarkInternal(element);
    }
    return element._q_;
  }
  // lie to everything else...
  return QuarkLogger.error(
    "Quark: Element not found",
  ) as unknown as InstanceType<typeof QuarkInternal>;
};

export class QuarkInternal {
  element: WeakRef<HTMLElement>;
  loop: {
    item?: any;
    index?: any;
    hash?: any;
    key?: any;
  } = {};
  instances: {
    [hash: string]: {
      modules: Record<string, any>;
      vars: Record<string, [string, any] | null>;
      attributes: Record<string, boolean>;
      rules: {
        [id: number]: {
          listeners: Record<string, Array<UtilFn | undefined>>;
        };
      };
    };
  } = {};
  constructor(_element: HTMLElement) {
    const element = _element as unknown as TQuarkElement;
    if (!element._q_) {
      this.element = new WeakRef(element);
      element._q_ = this;
    }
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
  getLoopKey() {
    return this.loop.key;
  }
  setLoopKey(value) {
    this.loop.key = value;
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
        attributes: {},
        rules: {},
      };
    }
    return this.instances[quarkHash];
  }
  getRule(instance, ruleId) {
    if (!instance.rules[ruleId]) {
      instance.rules[ruleId] = {
        listeners: {},
      };
    }
    return instance.rules[ruleId];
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
    ruleId: number,
    type: "variable" | "listener" | "attribute",
    key: string,
    // unused
    _value?: string,
  ) {
    const instance = this.getInstance(quarkHash);
    if (type === "variable") {
      return instance.vars[key] !== undefined;
    } else if (type === "listener") {
      const rule = this.getRule(instance, ruleId);
      return !!rule.listeners[key]; // ?.has?.(value);
    } else if (type === "attribute") {
      return !!instance.attributes[key];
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
  getAllAttrs(quarkHash: string): Record<string, boolean> {
    const instance = this.getInstance(quarkHash);
    return instance.attributes;
  }
  setAttr(
    quarkHash: string,
    name: string,
    value: string | null | undefined | unknown | boolean,
  ) {
    const elementRef = this.element.deref();
    if (!elementRef) return;
    const instance = this.getInstance(quarkHash);
    const _val = typeof value === "boolean" ? (value ? "" : null) : value;
    const shouldRemove = isNullish(_val);
    const oldVal = elementRef.getAttribute(name);
    if (_val !== oldVal) {
      elementRef[shouldRemove ? "removeAttribute" : "setAttribute"](
        name,
        _val as string,
      );
      instance.attributes[name] = true;
    }
  }
  setContentAttr(quarkHash: string) {
    const instance = this.getInstance(quarkHash);
    instance.attributes.content = true;
  }
  getModule(quarkHash, moduleName = "dfault") {
    const instance = this.getInstance(quarkHash);
    return instance.modules[moduleName];
  }
  getModules(quarkHash) {
    const instance = this.getInstance(quarkHash);
    return instance.modules;
  }

  getListeners(quarkHash, ruleId, eventType) {
    const instance = this.getInstance(quarkHash);
    const rule = this.getRule(instance, ruleId);
    if (!rule.listeners[eventType]) {
      rule.listeners[eventType] = [];
    }
    // TODO: global tracker to clean up listeners on Quark.unregister()
    // above: const GLOBAL_TRACKER = new WeakMap<string, WeakMap<HTMLElement, Set<UtilFn>>>()
    // if (!GLOBAL_TRACKER.has(hash)) {
    //   GLOBAL_TRACKER.set(hash, new WeakMap());
    // }
    // const set = element.__quark_listeners__[hash][eventType];
    // if (!GLOBAL_TRACKER.get(hash)?.has(set)) {
    //   GLOBAL_TRACKER.get(hash)?.add(set);
    // }
    return rule.listeners[eventType];
  }
  setListeners(quarkHash, ruleId, eventType, value) {
    const instance = this.getInstance(quarkHash);
    const rule = this.getRule(instance, ruleId);
    rule.listeners[eventType] = value;
  }

  removeAllListeners(quarkHash, ruleId, eventType) {
    const listenerArray = this.getListeners(quarkHash, ruleId, eventType);
    this.removeListeners(quarkHash, ruleId, eventType, listenerArray);
    this.setListeners(quarkHash, ruleId, eventType, []);
  }

  removeListeners(quarkHash, ruleId, eventType, fnList: EventListener[]) {
    const elementRef = this.element.deref();
    if (!elementRef) return;
    const listenerArray = this.getListeners(quarkHash, ruleId, eventType);
    fnList.forEach((fn) => {
      if (fn) {
        elementRef.removeEventListener(eventType, fn);
        listenerArray[listenerArray.indexOf(fn)] = undefined;
      }
    });
  }

  setOrderedListeners(quarkHash, ruleId, eventType, fnList) {
    const elementRef = this.element.deref();
    if (!elementRef) return;
    let listenerArray = this.getListeners(quarkHash, ruleId, eventType);
    if (fnList.length !== listenerArray.length) {
      // remove all listeners
      this.removeAllListeners(quarkHash, ruleId, eventType);
    }
    // need to get the listener array again since removeAllListeners sets new array
    listenerArray = this.getListeners(quarkHash, ruleId, eventType);
    if (listenerArray.length === 0) {
      fnList.forEach((fn) => {
        if (fn) {
          elementRef.addEventListener(eventType, fn);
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
              elementRef.removeEventListener(eventType, existingListener);
            }
            if (fn) {
              elementRef.addEventListener(eventType, fn);
            }
            listenerArray[index] = fn;
          }
        } else {
          // if the function is undefined, remove the listener
          elementRef.removeEventListener(eventType, listenerArray[index]);
          listenerArray[index] = undefined;
        }
      });
    }
  }
}
