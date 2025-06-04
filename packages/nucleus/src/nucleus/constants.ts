import { camelToDash } from "../common";
import CommonElement from "./common-element";
import type { DefaultPropsConfig } from "./types";

export const DEFAULT_PROPS: DefaultPropsConfig = {
  didOnConnected: {
    type: "boolean",
    notify: false,
    attr: false,
  },
  didOnAdopted: {
    type: "boolean",
    notify: false,
    attr: false,
  },
  didOnDisconnected: {
    type: "boolean",
    notify: false,
    attr: false,
  },
  renderRoot: {
    type: "element",
    notify: true,
    attr: false,
  },
};

export const PROTECTED_PROP_NAMES = [
  // NucleusIntern static properties
  "config",
  "onConnectedCallbacks",
  "onConstructedCallbacks",
  "onAdoptedCallbacks",
  "onPropSetCallbacks",
  "onPropUnsetCallbacks",
  "onPropChangedCallbacks",
  "onPromiseResolvedCallbacks",
  "onPromiseRejectedCallbacks",
  "onDisconnectedCallbacks",
  "onBroadcastCallbacks",
  "onEventCallbacks",
  "onEventDefaultCallbacks",
  "NucleusElement",
  // NucleusElement instance properties
  "element",
  "subClass",
  "eventListeners",
  "disconnectedEventListeners",
  "broadcastListeners",
  "disconnectedBroadcastListeners",
  "props",
  "queueManager",
  "debug",
  // CommonElement static properties
  ...Object.keys(CommonElement),
  // Element static properties
  "observedAttributes",
  "NucleusInternal",
  // Element instance properties
  "_n_",
  "_q_",
  "connectedCallback",
  "adoptedCallback",
  "disconnectedCallback",
  "attributeChangedCallback",
  ...Object.keys(DEFAULT_PROPS),
  // Other
  "returns",
];

export const PROTECTED_ATTR_NAMES = [
  /^q-/,
  /^n-/,
  /^on-/,
  /^off-/,
  ...PROTECTED_PROP_NAMES.map((p) => new RegExp(`^${camelToDash(p)}$`)),
];

export const PROPS_TO_DEEP_MERGE = ["style"];