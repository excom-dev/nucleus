import type NucleusElement from "./nucleus-element";
import type NucleusInternal from "./nucleus-internal";

export interface CommonNElement extends HTMLElement {
  // mocking _n_ for non-nucleus elements
  _n_: {
    element: CommonNElement;
    debug: NucleusInternal["debug"];
    customEventQueue: NucleusInternal["customEventQueue"];
    eventListeners: NucleusInternal["eventListeners"];
    disconnectedEventListeners: NucleusInternal["disconnectedEventListeners"];
    broadcastListeners: NucleusInternal["broadcastListeners"];
    disconnectedBroadcastListeners: NucleusInternal["disconnectedBroadcastListeners"];
  };
  didOnConnected?: NucleusElement["didOnConnected"];
}

export const getNamespace = (
  _element: CommonNElement | HTMLElement | NucleusElement
): CommonNElement["_n_"] => {
  const element = _element as CommonNElement;
  if (!element._n_) {
    element._n_ = {
      element: element,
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
