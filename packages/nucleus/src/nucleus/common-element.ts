import { NucleusError } from "./nucleus-error";
import NucleusInternal from "./nucleus-internal";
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

const findExistingListener = (
  listenerArray,
  type,
  fn,
  { compareAgainstSrc } = { compareAgainstSrc: false }
) => {
  let isSameInstance = false;
  const foundIndex = listenerArray.findIndex(([t, f]) => {
    isSameInstance = f === fn;
    return (
      t === type &&
      (isSameInstance ||
      // @ts-ignore
      (fn._effectorSrcString
        ? fn._effectorSrcString === f._effectorSrcString
        : false) ||
      // This check is to see if raw function passed in matches an effector's source
      compareAgainstSrc
        ? fn === f._effectorSrc
        : false)
    );
  });
  return {
    foundIndex,
    isSameInstance,
  };
};

export const BROADCAST_CHANNEL = new EventTarget();

export const CommonElement = {
  // Custom methods
  addListener(type, _fn, _opts = {}) {
    const element = this as unknown as MockCommonElement;
    initNamespace(element);

    // TODO clean up this inconsistent _parent args mess
    // @ts-ignore
    const { _parent, _broadcast, ...opts } = _opts;
    // @ts-ignore
    // @ts-ignore
    const fn = _fn._effector
      ? _fn
      : // opts._parent is for binding top-level element for returned effector object
        effector(_parent ?? element, _fn, { captureSrc: true });
    const listenerArray = _broadcast
      ? element._n_.broadcastListeners
      : element._n_.eventListeners;
    const { foundIndex, isSameInstance } = findExistingListener(
      listenerArray,
      type,
      fn
    );
    const host = _broadcast ? BROADCAST_CHANNEL : element;
    if (foundIndex < 0) {
      // if listener doesn't exist, add it
      host.addEventListener.apply(host, [type, fn, opts]);
      // @ts-ignore
      listenerArray.push([type, fn, opts]);
    } else if (!isSameInstance) {
      // replace listener if newer function with identical src is applied
      const previousListener = listenerArray[foundIndex];
      host.removeEventListener.apply(host, previousListener);
      host.addEventListener.apply(host, [type, fn, opts]);
      // @ts-ignore
      listenerArray[foundIndex] = [type, fn, opts];
    }
    // do nothing if same instance of listener already exists
  },

  addBroadcastListener(type, fn, opts = {}) {
    CommonElement.addListener.apply(this, [
      type,
      fn,
      { ...opts, _broadcast: true },
    ]);
  },

  removeListener(type, fn, _opts = { _broadcast: false }) {
    const element = this as unknown as MockCommonElement;
    initNamespace(element);

    const { _broadcast, ...opts } = _opts;

    const listenerArray = _broadcast
      ? element._n_.broadcastListeners
      : element._n_.eventListeners;
    const { foundIndex } = findExistingListener(listenerArray, type, fn, {
      compareAgainstSrc: true,
    });
    const listenerArgsToRemove = listenerArray[foundIndex] || [type, fn, opts];

    if (!_broadcast) {
      element.removeEventListener.apply(element, listenerArgsToRemove);
      element._n_.eventListeners = element._n_.eventListeners.filter(
        ([t, f]) =>
          !(t === listenerArgsToRemove[0] && f === listenerArgsToRemove[1])
      );
    } else {
      BROADCAST_CHANNEL.removeEventListener.apply(
        BROADCAST_CHANNEL,
        listenerArgsToRemove
      );
      element._n_.broadcastListeners = element._n_.broadcastListeners.filter(
        ([t, f]) =>
          !(t === listenerArgsToRemove[0] && f === listenerArgsToRemove[1])
      );
    }
  },

  removeBroadcastListener(type, fn, opts = {}) {
    CommonElement.removeListener.apply(this, [
      type,
      fn,
      { ...opts, _broadcast: true },
    ]);
  },

  addListeners(...args) {
    args.forEach(([type, listener, options]) =>
      CommonElement.addListener.apply(this, [type, listener, options])
    );
  },

  addBroadcastListeners(...args) {
    args.forEach(([type, listener, options]) =>
      CommonElement.addListener.apply(this, [
        type,
        listener,
        { ...(options || {}), _broadcast: true },
      ])
    );
  },

  removeListeners(...args) {
    args.forEach((params) => CommonElement.removeListener.apply(this, params));
  },

  removeBroadcastListeners(...args) {
    args.forEach(([type, listener, options]) =>
      CommonElement.removeListeners.apply(this, [
        type,
        listener,
        { ...(options || {}), _broadcast: true },
      ])
    );
  },

  toggleListeners(...args) {
    args.forEach(([type, listener, toggle, options]) => {
      const action = toggle ? "addListener" : "removeListener";
      CommonElement[action].apply(this, [type, listener, options]);
    });
  },

  toggleBroadcastListeners(...args) {
    args.forEach(([type, listener, toggle, options]) => {
      const action = toggle ? "addListener" : "removeListener";
      CommonElement[action].apply(this, [
        type,
        listener,
        { ...(options || {}), _broadcast: true },
      ]);
    });
  },

  removeAllListeners(opts = { _broadcast: false }) {
    const element = this as unknown as MockCommonElement;
    initNamespace(element);
    if (!opts?._broadcast) {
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
    CommonElement.removeAllListeners.apply(this, [{ _broadcast: true }]);
  },

  internal_disconnectEventListeners(opts = { _broadcast: false }) {
    const element = this as unknown as MockCommonElement;
    initNamespace(element);
    if (!opts?._broadcast) {
      element._n_.disconnectedEventListeners = element._n_.eventListeners || [];
      element._n_.eventListeners?.forEach((params) =>
        CommonElement.removeListener.apply(element, params)
      );
    } else {
      element._n_.disconnectedBroadcastListeners =
        element._n_.broadcastListeners || [];
      element._n_.broadcastListeners?.forEach((params) =>
        CommonElement.removeListener.apply(element, [
          params[0],
          params[1],
          { ...(params[2] || {}), _broadcast: true },
        ])
      );
    }
  },
  internal_disconnectBroadcastListeners(opts = {}) {
    CommonElement.internal_disconnectEventListeners.apply(this, [
      { ...opts, _broadcast: true },
    ]);
  },

  internal_reconnectEventListeners(opts = { _broadcast: false }) {
    const element = this as unknown as MockCommonElement;
    initNamespace(element);
    if (!opts?._broadcast) {
      element._n_.disconnectedEventListeners?.forEach((params) =>
        CommonElement.addListener.apply(element, params)
      );
      element._n_.disconnectedEventListeners = [];
    } else {
      element._n_.disconnectedBroadcastListeners?.forEach((params) =>
        CommonElement.addListener.apply(element, [
          params[0],
          params[1],
          { ...(params[2] || {}), _broadcast: true },
        ])
      );
      element._n_.disconnectedBroadcastListeners = [];
    }
  },
  internal_reconnectBroadcastListeners(opts = {}) {
    CommonElement.internal_reconnectEventListeners.apply(this, [
      { ...opts, _broadcast: true },
    ]);
  },

  emit(type, eventInitObj = {}, opts = { _broadcast: false }) {
    if (!type) {
      throw new NucleusError("Event type is required");
    }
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
      opts._broadcast ||
      ((!(element._n_ instanceof NucleusInternal) || element.didOnConnected) &&
        element.parentNode)
    ) {
      (opts._broadcast ? BROADCAST_CHANNEL : element).dispatchEvent(event);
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
      { _broadcast: true },
    ]);
  },

  broadcasts(...eventConfigs) {
    const element = this as unknown as MockCommonElement;
    return eventConfigs.map((conf) =>
      CommonElement.broadcast.apply(element, conf)
    );
  },
};
