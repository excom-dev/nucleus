import type { NEvent, TCommonElement } from "./nucleus-types";
import { functionalMutator } from "./nucleus-utils";
import NInternal from "./n-internal";

type _TCommonElement = TCommonElement & {
  _n_: NInternal;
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

const initNInternal = (element: _TCommonElement) => {
  if (!element._n_) {
    element._n_ = new NInternal(element);
  }
};

export const CommonElement: _TCommonElement = {
  // Custom methods
  addListener(type, _fn, _opts = {}, meta = {}) {
    const element = this as unknown as _TCommonElement;
    initNInternal(element);

    // TODO clean up this inconsistent _parent args mess
    const { _parent, ...opts } = _opts;
    const parent = _parent || meta._parent;
    if (!element._n_.eventListeners) {
      element._n_.eventListeners = [];
    }
    const fn = _fn._effector
      ? _fn
      : // meta.parent is for binding top-level element for returned effector object
        functionalMutator(parent ?? element, _fn, { captureSrc: true });
    let sameInstance = false;
    const existingListenerIndex = element._n_.eventListeners.findIndex(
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
      element._n_.eventListeners.push([type, fn, opts]);
    } else if (!sameInstance) {
      // replace listener if newer function with identical src is applied
      const previousListener =
        element._n_.eventListeners[existingListenerIndex];
      element.removeEventListener.apply(element, previousListener);
      element.addEventListener.apply(element, [type, fn, opts]);
      element._n_.eventListeners[existingListenerIndex] = [type, fn, opts];
    }
    // do nothing if same instance of listener already exists
  },

  removeListener(type, fn, opts = {}) {
    const element = this as unknown as _TCommonElement;
    initNInternal(element);

    element.removeEventListener.apply(element, [type, fn, opts]);
    if (!element._n_.eventListeners) {
      element._n_.eventListeners = [];
    }
    element._n_.eventListeners = element._n_.eventListeners.filter(
      ([t, f]) => t === type && f === fn
    );
  },

  addListeners(..._args) {
    const element = this as unknown as _TCommonElement;
    initNInternal(element);

    const { args, meta } = parseArgs(_args);
    args.forEach(([type, listener, options]) =>
      CommonElement.addListener.apply(element, [
        type,
        listener,
        { ...(options || {}), ...(meta || {}) },
      ])
    );
  },

  removeListeners(..._args) {
    const element = this as unknown as _TCommonElement;
    initNInternal(element);

    // meta is not used here
    const { args } = parseArgs(_args);
    args.forEach((params) => CommonElement.removeListener.apply(element, params));
  },

  toggleListeners(..._args) {
    const element = this as unknown as _TCommonElement;
    initNInternal(element);

    const { args, meta } = parseArgs(_args);
    args.forEach(([type, listener, toggle, options]) => {
      const action = toggle ? "addListener" : "removeListener";
      CommonElement[action].apply(element, [
        type,
        listener,
        { ...(options || {}), ...(meta || {}) },
      ]);
    });
  },

  removeAllListeners() {
    const element = this as unknown as _TCommonElement;
    initNInternal(this);

    element._n_.eventListeners?.forEach((params) =>
      CommonElement.removeListener.apply(element, params)
    );
  },

  internal_disconnectEventListeners() {
    const element = this as unknown as _TCommonElement;
    initNInternal(this);

    element._n_.disconnectedEventListeners = element._n_.eventListeners || [];
    element._n_.eventListeners?.forEach((params) =>
      CommonElement.removeListener.apply(element, params)
    );
  },

  internal_reconnectEventListeners() {
    const element = this as unknown as _TCommonElement;
    initNInternal(this);

    element._n_.disconnectedEventListeners?.forEach((params) =>
      CommonElement.addListener.apply(element, params)
    );
    element._n_.disconnectedEventListeners = [];
  },

  // @ts-ignore
  emit(type, eventInitObj = {}) {
    const { target, ...eventInit } = eventInitObj;
    const element = (target || this) as _TCommonElement;
    initNInternal(element);
    
    const event = new CustomEvent(type, {
      bubbles: true,
      cancelable: true,
      composed: true,
      ...eventInit,
    }) as unknown as NEvent<TCommonElement>;
    if (!element._n_?.customEventQueue) {
      element._n_.customEventQueue = [];
    }
    if (element._n_?.isConnected !== false && element.parentNode) {
      element.dispatchEvent(event);
    } else {
      element._n_?.customEventQueue.push(event);
    }
    return event;
  },

  emits(...eventConfigs) {
    const element = this as unknown as _TCommonElement;
    return eventConfigs.map((conf) => CommonElement.emit.apply(element, conf));
  },
};
