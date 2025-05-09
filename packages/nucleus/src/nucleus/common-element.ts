import type { EventListenerArgs } from "./nucleus-types";
import { effector } from "./nucleus-utils";

type MockCommonElement = {
  // mocking _n_ for native elements
  _n_: {
    customEventQueue: CustomEvent[];
    eventListeners: EventListenerArgs[];
    disconnectedEventListeners: EventListenerArgs[];
    broadcastListeners: EventListenerArgs[];
    disconnectedBroadcastListeners: EventListenerArgs[];
  };
  didOnConnected?: boolean;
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
      disconnectedBroadcastListeners: [],
      broadcastListeners: [],
    };
  }
  if (!element._n_.eventListeners) {
    element._n_.eventListeners = [];
  }
  if (!element._n_.broadcastListeners) {
    element._n_.broadcastListeners = [];
  }
  if (!element._n_?.customEventQueue) {
    element._n_.customEventQueue = [];
  }
};

export const BROADCAST_CHANNEL = new EventTarget();

export const CommonElement = {
  // Custom methods
  addListener(type, _fn, _opts = {}, meta = {}) {
    const element = this as unknown as MockCommonElement;
    initNamespace(element);

    // TODO clean up this inconsistent _parent args mess
    // @ts-ignore
    const { _parent, broadcast, ...opts } = _opts;
    // @ts-ignore
    const parent = _parent || meta._parent;
    // @ts-ignore
    const fn = _fn._effector
      ? _fn
      : // meta.parent is for binding top-level element for returned effector object
        effector(parent ?? element, _fn, { captureSrc: true });
    let sameInstance = false;
    const listenerArray = broadcast
      ? element._n_.broadcastListeners
      : element._n_.eventListeners;
    const existingListenerIndex = listenerArray.findIndex(([t, f]) => {
      sameInstance = f === fn;
      return (
        t === type &&
        (sameInstance ||
          // @ts-ignore
          (fn._effectorSrc ? fn._effectorSrc === f._effectorSrc : false))
      );
    });
    const host = broadcast ? BROADCAST_CHANNEL : element;
    if (existingListenerIndex < 0) {
      // if listener doesn't exist, add it
      host.addEventListener.apply(host, [type, fn, opts]);
      // @ts-ignore
      listenerArray.push([type, fn, opts]);
    } else if (!sameInstance) {
      // replace listener if newer function with identical src is applied
      const previousListener = listenerArray[existingListenerIndex];
      host.removeEventListener.apply(host, previousListener);
      host.addEventListener.apply(host, [type, fn, opts]);
      // @ts-ignore
      listenerArray[existingListenerIndex] = [type, fn, opts];
    }
    // do nothing if same instance of listener already exists
  },

  addBroadcastListener(type, fn, opts = {}, meta = {}) {
    CommonElement.addListener.apply(this, [
      type,
      fn,
      { ...opts, broadcast: true },
      meta
    ]);
  },

  removeListener(type, fn, _opts = { broadcast: false }) {
    const element = this as unknown as MockCommonElement;
    initNamespace(element);

    const { broadcast, ...opts } = _opts;
    if (!broadcast) {
      element.removeEventListener.apply(element, [type, fn, opts]);
      element._n_.eventListeners = element._n_.eventListeners.filter(
        ([t, f]) => t === type && f === fn
      );
    } else {
      BROADCAST_CHANNEL.removeEventListener.apply(
        BROADCAST_CHANNEL,
        [type, fn, opts]
      );
      element._n_.broadcastListeners = element._n_.broadcastListeners.filter(
        ([t, f]) => t === type && f === fn
      );
    }
  },

  removeBroadcastListener(type, fn, opts = {}) {
    CommonElement.removeListener.apply(this, [
      type,
      fn,
      { ...opts, broadcast: true },
    ]);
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

  addBroadcastListeners(..._args) {
    const element = this as unknown as MockCommonElement;
    initNamespace(element);

    const { args, meta } = parseArgs(_args);
    args.forEach(([type, listener, options]) =>
      CommonElement.addListener.apply(element, [
        type,
        listener,
        { ...(options || {}), ...(meta || {}), broadcast: true },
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

  removeBroadcastListeners(..._args) {
    const element = this as unknown as MockCommonElement;
    initNamespace(element);

    // meta is not used here
    const { args } = parseArgs(_args);
    args.forEach((params) =>
      CommonElement.removeListeners.apply(element, [
        params[0],
        params[1],
        { ...(params[2] || {}), broadcast: true },
      ])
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

  toggleBroadcastListeners(..._args) {
    const element = this as unknown as MockCommonElement;
    initNamespace(element);

    const { args, meta } = parseArgs(_args);
    args.forEach(([type, listener, toggle, options]) => {
      const action = toggle ? "addListener" : "removeListener";
      CommonElement[action].apply(element, [
        type,
        listener,
        { ...(options || {}), ...(meta || {}), broadcast: true },
      ]);
    });
  },

  removeAllListeners(opts = { broadcast: false }) {
    const element = this as unknown as MockCommonElement;
    initNamespace(this);

    if (!opts?.broadcast) {
      element._n_.eventListeners?.forEach((params) =>
        CommonElement.removeListener.apply(element, params)
      );
    } else {
      element._n_.broadcastListeners?.forEach((params) =>
        CommonElement.removeListener.apply(element, params)
      );
    }
  },

  removeAllBroadcastListeners() {
    CommonElement.removeAllListeners.apply(this, [{ broadcast: true }]);
  },

  internal_disconnectEventListeners(opts = { broadcast: false }) {
    const element = this as unknown as MockCommonElement;
    initNamespace(this);
    if (!opts?.broadcast) {
      element._n_.disconnectedEventListeners = element._n_.eventListeners || [];
      element._n_.eventListeners?.forEach((params) =>
        CommonElement.removeListener.apply(element, params)
      );
    } else {
      element._n_.disconnectedBroadcastListeners =
        element._n_.broadcastListeners || [];
      element._n_.broadcastListeners?.forEach((params) =>
        CommonElement.removeListener.apply(element, [params[0], params[1], {...(params[2] || {}), broadcast: true }])
      );
    }
  },

  internal_reconnectEventListeners(opts = { broadcast: false }) {
    const element = this as unknown as MockCommonElement;
    initNamespace(this);
    if (!opts?.broadcast) {
      element._n_.disconnectedEventListeners?.forEach((params) =>
        CommonElement.addListener.apply(element, params)
      );
      element._n_.disconnectedEventListeners = [];
    } else {
      element._n_.disconnectedBroadcastListeners?.forEach((params) =>
        CommonElement.addListener.apply(element, [params[0], params[1], {...(params[2] || {}), broadcast: true }])
      );
      element._n_.disconnectedBroadcastListeners = [];
    }
  },

  emit(type, eventInitObj = {}, opts = { broadcast: false }) {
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
    // if not nucleus element or is connected nucleus element, emit
    if (
      opts.broadcast ||
      ((!element._n_ || element.didOnConnected) && element.parentNode)
    ) {
      (opts.broadcast
        ? BROADCAST_CHANNEL
        : element
      ).dispatchEvent(event);
    } else {
      element._n_?.customEventQueue.push(event);
    }
    return event;
  },

  emits(...eventConfigs) {
    const element = this as unknown as MockCommonElement;
    return eventConfigs.map((conf) => CommonElement.emit.apply(element, conf));
  },

  broadcast(type, eventInitObj = {}) {
    CommonElement.emit.apply(this, [
      type,
      { ...eventInitObj, bubbles: false },
      { broadcast: true },
    ]);
  },

  broadcasts(...eventConfigs) {
    const element = this as unknown as MockCommonElement;
    return eventConfigs.map((conf) =>
      CommonElement.broadcast.apply(element, conf)
    );
  },
};
