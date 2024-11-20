import type { NEvent, TCommonElement } from "./nucleus-types";
import { functionalMutator } from "./nuke-utils";

type _TCommonElement = TCommonElement & {
  _eventListeners: [string, EventListener, EventListenerOptions][];
  _disconnectedEventListeners: [string, EventListener, EventListenerOptions][];
  _customEventQueue?: any[];
  parentNode?: any;
  addEventListener: HTMLElement["addEventListener"];
  removeEventListener: HTMLElement["removeEventListener"];
  dispatchEvent: HTMLElement["dispatchEvent"];
};

const parseArgs = (_args: any[]) => {
  const hasMeta = !Array.isArray(_args.slice(-1)[0]);
  return {
    args: hasMeta ? _args.slice(0, -1) : _args,
    meta: hasMeta ? _args.slice(-1)[0] : undefined,
  };
};

export const CommonElement: _TCommonElement = {
  // Custom methods
  addListener(type, _fn, _opts = {}, meta = {}) {
    // TODO clean up this inconsistent _parent args mess
    const { _parent, ...opts } = _opts;
    const parent = _parent || meta._parent;
    const element = this as unknown as _TCommonElement;
    if (!element._eventListeners) {
      element._eventListeners = [];
    }
    const fn = _fn._effector
      ? _fn
      : // meta.parent is for binding top-level element for returned effector object
        functionalMutator(parent ?? element, _fn, { captureSrc: true });
    let sameInstance = false;
    const existingListenerIndex = element._eventListeners.findIndex(
      ([t, f]) => {
        sameInstance = f === fn;
        return (
          t === type &&
          (sameInstance ||
            (fn._effectorSrc ? fn._effectorSrc === f._effectorSrc : false))
        );
      }
    );
    if (existingListenerIndex < 0) {
      // if listener doesn't exist, add it
      element.addEventListener.apply(element, [type, fn, opts]);
      element._eventListeners.push([type, fn, opts]);
    } else if (!sameInstance) {
      // replace listener if newer function with identical src is applied
      const previousListener = element._eventListeners[existingListenerIndex];
      element.removeEventListener.apply(element, previousListener);
      element.addEventListener.apply(element, [type, fn, opts]);
      element._eventListeners[existingListenerIndex] = [type, fn, opts];
    }
    // do nothing if same instance of listener already exists
  },

  removeListener(type, fn, opts = {}) {
    const element = this as unknown as _TCommonElement;
    element.removeEventListener.apply(element, [type, fn, opts]);
    if (!element._eventListeners) {
      element._eventListeners = [];
    }
    element._eventListeners = element._eventListeners.filter(
      ([t, f]) => t === type && f === fn
    );
  },

  addListeners(..._args) {
    const { args, meta } = parseArgs(_args);
    args.forEach(([type, listener, options]) =>
      CommonElement.addListener.apply(this, [
        type,
        listener,
        { ...(options || {}), ...(meta || {}) },
      ])
    );
  },

  removeListeners(..._args) {
    // meta is not used here
    const { args } = parseArgs(_args);
    args.forEach((params) => CommonElement.removeListener.apply(this, params));
  },

  toggleListeners(..._args) {
    const { args, meta } = parseArgs(_args);
    args.forEach(([type, listener, toggle, options]) => {
      const action = toggle ? "addListener" : "removeListener";
      CommonElement[action].apply(this, [
        type,
        listener,
        { ...(options || {}), ...(meta || {}) },
      ]);
    });
  },

  removeAllListeners() {
    const element = this as unknown as _TCommonElement;
    element._eventListeners?.forEach((params) =>
      CommonElement.removeListener.apply(element, params)
    );
  },

  internal_disconnectEventListeners() {
    const element = this as unknown as _TCommonElement;
    element._disconnectedEventListeners = element._eventListeners || [];
    element._eventListeners?.forEach((params) =>
      CommonElement.removeListener.apply(element, params)
    );
  },

  internal_reconnectEventListeners() {
    const element = this as unknown as _TCommonElement;
    element._disconnectedEventListeners?.forEach((params) =>
      CommonElement.addListener.apply(element, params)
    );
    element._disconnectedEventListeners = [];
  },

  // @ts-ignore
  emit(type, eventInitObj = {}) {
    const { target, ...eventInit } = eventInitObj;
    const element = (target || this) as _TCommonElement;

    const event = new CustomEvent(type, {
      bubbles: true,
      cancelable: true,
      composed: true,
      ...eventInit,
    }) as unknown as NEvent<TCommonElement>;
    if (!element._customEventQueue) {
      element._customEventQueue = [];
    }
    if (element._isConnected !== false && element.parentNode) {
      element.dispatchEvent(event);
    } else {
      element._customEventQueue.push(event);
    }
    return event;
  },
};
