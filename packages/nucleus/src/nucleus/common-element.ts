import { CommonLogger } from "../common";
import type NucleusElement from "./nucleus-element";
import type { BuiltConfig, EmitArgs, NativeNElement } from "./types";
import type TNucleusInternal from "./nucleus-internal";
type EArgs = EmitArgs<HTMLElement>;

const findExistingListenerIndex = (listenerArray, type, fn) => {
  return listenerArray.findIndex(([t, f]) => t === type && f === fn);
};

export const getNamespace = (
  _element: NativeNElement | HTMLElement | NucleusElement
): NativeNElement["_n_"] => {
  const element = _element as NativeNElement;
  if (!element._n_) {
    element._n_ = {
      element: element,
      debug: { instructions: [] },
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
  return element._n_;
};

export const buildEventType = (
  type: string,
  internalConstructor: typeof TNucleusInternal | undefined,
  opts = { _broadcast: false }
): string => {
  // @ts-ignore fast & loose
  const config = internalConstructor?.config as BuiltConfig;
  if (!opts._broadcast && config?.events?.[type]?.prefixWithTag) {
    return `${config.tag}-${type}`;
  } else if (opts._broadcast && config?.broadcasts?.[type]?.prefixWithTag) {
    return `${config.tag}-${type}`;
  }
  return type;
};

export const BROADCAST_CHANNEL = new EventTarget();

if (import.meta.env.DEV) {
  // @ts-ignore TODO remove eventually
  window.BROADCAST_CHANNEL = BROADCAST_CHANNEL;
}

const CommonElement = {
  addListener(_type, fn, _opts = { _broadcast: false }) {
    const { element, internalConstructor } = getNamespace(this);
    const type = buildEventType(_type, internalConstructor, _opts);

    // @ts-ignore - TODO clean up this inconsistent _parent args approach
    const { _broadcast, ...opts } = _opts;
    const listenerArray = _broadcast
      ? element._n_.broadcastListeners
      : element._n_.eventListeners;
    const foundIndex = findExistingListenerIndex(listenerArray, type, fn);
    const host = _broadcast ? BROADCAST_CHANNEL : element;
    if (foundIndex < 0) {
      // if listener doesn't exist, add it
      host.addEventListener.apply(host, [type, fn, opts]);
      // @ts-ignore add typing here
      listenerArray.push([type, fn, opts]);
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

  removeListener(_type, fn, _opts = { _broadcast: false }) {
    const { element, internalConstructor } = getNamespace(this);
    const type = buildEventType(_type, internalConstructor, _opts);

    const { _broadcast } = _opts;

    const listenerArray = _broadcast
      ? element._n_.broadcastListeners
      : element._n_.eventListeners;
    const foundIndex = findExistingListenerIndex(listenerArray, type, fn);
    if (foundIndex > -1) {
      const listenerArgsToRemove = listenerArray[foundIndex];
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
    const { element } = getNamespace(this);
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
    const { element } = getNamespace(this);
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
    const { element } = getNamespace(this);
    if (!opts?._broadcast) {
      element._n_.disconnectedEventListeners
        // currently, "once" listeners are not reconnected, due to infeasibility of tracking whether they have already been called
        ?.filter((params) => !params?.[2]?.once)
        ?.forEach((params) => CommonElement.addListener.apply(element, params));
      element._n_.disconnectedEventListeners = [];
    } else {
      element._n_.disconnectedBroadcastListeners
        ?.filter((params) => !params?.[2]?.once)
        ?.forEach((params) =>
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

  emit(
    _type: EArgs[0],
    eventInitObj: EArgs[1] = {},
    opts = { _broadcast: false }
  ) {
    const { target, ...eventInit } = eventInitObj;
    const el = target || this;
    if (!_type || !el) {
      throw new Error(
        `CommonElement.emit: Event target and type are required.`
      );
    }
    const { element, internalConstructor } = getNamespace(el);
    const type = buildEventType(_type, internalConstructor, opts);

    const event = new CustomEvent(type, {
      bubbles: true,
      cancelable: true,
      composed: true,
      ...eventInit,
    });
    if (element.isConnected) {
      (opts._broadcast ? BROADCAST_CHANNEL : element).dispatchEvent(event);
    } else {
      CommonLogger.warn(
        `CommonElement.emit: Element is not connected: "${
          element.localName
        }". Tried to dispatch ${
          opts._broadcast ? "broadcast" : "event"
        } "${type}". This means your element is likely incorrectly emitting events either before connection (possibly eager prop handlers or firing event in .onConstructed()) or after disconnection (possibly due to a lack of cleanup code in .onDisconnected()). Failure to fix this issue may lead to memory leaks or unexpected behavior.`
      );
    }
    return event;
  },

  emits(...eventConfigs) {
    const { element } = getNamespace(this);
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
    const { element } = getNamespace(this);
    return eventConfigs.map((conf) =>
      CommonElement.broadcast.apply(element, conf)
    );
  },
};

export default CommonElement;
