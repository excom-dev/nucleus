import type { EventListenerArgs } from "./nucleus-types";
import { effector } from "./nucleus-utils";

type MockCommonElement = {
  // mocking _n_ for native elements
  _n_: {
    customEventQueue: CustomEvent[];
    eventListeners: EventListenerArgs[];
    disconnectedEventListeners: EventListenerArgs[];
    isConnected?: boolean;
    hasBeenConnected?: boolean;
  };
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

const initNamespace = (element: MockCommonElement) => {
  if (!element._n_) {
    element._n_ = {
      customEventQueue: [],
      eventListeners: [],
      disconnectedEventListeners: [],
    };
  }
};

export const CommonElement = {
  // Custom methods
  addListener(type, _fn, _opts = {}, meta = {}) {
    const element = this as unknown as MockCommonElement;
    initNamespace(element);

    // TODO clean up this inconsistent _parent args mess
    // @ts-ignore
    const { _parent, ...opts } = _opts;
    // @ts-ignore
    const parent = _parent || meta._parent;
    if (!element._n_.eventListeners) {
      element._n_.eventListeners = [];
    }
    // @ts-ignore
    const fn = _fn._effector
      ? _fn
      : // meta.parent is for binding top-level element for returned effector object
        effector(parent ?? element, _fn, { captureSrc: true });
    let sameInstance = false;
    const existingListenerIndex = element._n_.eventListeners.findIndex(
      ([t, f]) => {
        sameInstance = f === fn;
        return (
          t === type &&
          (sameInstance ||
            // @ts-ignore
            (fn._effectorSrc ? fn._effectorSrc === f._effectorSrc : false))
        );
      }
    );
    if (existingListenerIndex < 0) {
      // if listener doesn't exist, add it
      element.addEventListener.apply(element, [type, fn, opts]);
      // @ts-ignore
      element._n_.eventListeners.push([type, fn, opts]);
    } else if (!sameInstance) {
      // replace listener if newer function with identical src is applied
      const previousListener =
        element._n_.eventListeners[existingListenerIndex];
      element.removeEventListener.apply(element, previousListener);
      element.addEventListener.apply(element, [type, fn, opts]);
      // @ts-ignore
      element._n_.eventListeners[existingListenerIndex] = [type, fn, opts];
    }
    // do nothing if same instance of listener already exists
  },

  removeListener(type, fn, opts = {}) {
    const element = this as unknown as MockCommonElement;
    initNamespace(element);

    element.removeEventListener.apply(element, [type, fn, opts]);
    if (!element._n_.eventListeners) {
      element._n_.eventListeners = [];
    }
    element._n_.eventListeners = element._n_.eventListeners.filter(
      ([t, f]) => t === type && f === fn
    );
  },

  addListeners(..._args) {
    const element = this as unknown as MockCommonElement;
    initNamespace(element);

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
    const element = this as unknown as MockCommonElement;
    initNamespace(element);

    // meta is not used here
    const { args } = parseArgs(_args);
    args.forEach((params) =>
      CommonElement.removeListener.apply(element, params)
    );
  },

  toggleListeners(..._args) {
    const element = this as unknown as MockCommonElement;
    initNamespace(element);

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
    const element = this as unknown as MockCommonElement;
    initNamespace(this);

    element._n_.eventListeners?.forEach((params) =>
      CommonElement.removeListener.apply(element, params)
    );
  },

  internal_disconnectEventListeners() {
    const element = this as unknown as MockCommonElement;
    initNamespace(this);

    element._n_.disconnectedEventListeners = element._n_.eventListeners || [];
    element._n_.eventListeners?.forEach((params) =>
      CommonElement.removeListener.apply(element, params)
    );
  },

  internal_reconnectEventListeners() {
    const element = this as unknown as MockCommonElement;
    initNamespace(this);

    element._n_.disconnectedEventListeners?.forEach((params) =>
      CommonElement.addListener.apply(element, params)
    );
    element._n_.disconnectedEventListeners = [];
  },

  emit(type, eventInitObj = {}) {
    // @ts-ignore
    const { target, ...eventInit } = eventInitObj;
    const element = (target || this) as MockCommonElement;
    initNamespace(element);

    const event = new CustomEvent(type, {
      bubbles: true,
      cancelable: true,
      composed: true,
      ...eventInit,
    });
    if (!element._n_?.customEventQueue) {
      element._n_.customEventQueue = [];
    }
    // if not nucleus element or is connected nucleus element, emit
    if ((!element._n_ || element._n_?.isConnected) && element.parentNode) {
      element.dispatchEvent(event);
    } else {
      element._n_?.customEventQueue.push(event);
    }
    return event;
  },

  emits(...eventConfigs) {
    const element = this as unknown as MockCommonElement;
    return eventConfigs.map((conf) => CommonElement.emit.apply(element, conf));
  },
};
