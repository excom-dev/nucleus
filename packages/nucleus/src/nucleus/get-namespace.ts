import type { EventListenerArgs, Obj } from "./nucleus-types";

export type MockCommonElement = {
  // mocking _n_ for native elements
  _n_: {
    debug: { state: Obj[] };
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

export const getNamespace = (element: MockCommonElement) => {
  if (!element._n_) {
    element._n_ = {
      debug: { state: [] },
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
  return element._n_;
};
