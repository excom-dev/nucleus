import { camelToDash } from "../common";
import CommonElement from "./common-element";
import { InstructionMethods } from "./instruction-methods";
import type { DefaultPropsConfig } from "./types";

const ALWAYS_IGNORE = [undefined, NaN, 0n];
export const IGNORED_STR_VALUES = [false, 0, ...ALWAYS_IGNORE];
export const IGNORED_NUM_VALUES = [false, "", ...ALWAYS_IGNORE];
export const IGNORED_BOOL_VALUES = [0, "", ...ALWAYS_IGNORE];
export const IGNORED_PROP_VALUES = [0, false, "", ...ALWAYS_IGNORE];
export const IGNORED_FUNC_VALUES = [null, ...IGNORED_PROP_VALUES];
export const IGNORED_STATE_VALUES = [null, ...IGNORED_PROP_VALUES];
export type TIGNORED_STATE_VALUES = void | undefined | null | false | "" | 0;

export const DEFAULT_PROPS: DefaultPropsConfig = {
  isMounted: {
    type: "boolean",
    notify: false,
    attr: false,
  },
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
  isMoving: {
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
  "connectedCallbacks",
  "constructedCallbacks",
  "adoptedCallbacks",
  "propSetCallbacks",
  "propUnsetCallbacks",
  "promiseResolvedCallbacks",
  "promiseRejectedCallbacks",
  "promiseCancelledCallbacks",
  "disconnectedCallbacks",
  "broadcastCallbacks",
  "eventCallbacks",
  "eventDefaultCallbacks",
  "NucleusElement",
  // NucleusElement instance properties
  "element",
  "internalConstructor",
  "eventListeners",
  "disconnectedEventListeners",
  "broadcastListeners",
  "disconnectedBroadcastListeners",
  "props",
  "queueManager",
  "debug",
  // InstructionMethods properties
  ...Object.keys(InstructionMethods),
  // CommonElement properties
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
  // `content` is too generic to allow. Also, Quark and CSS use this name to render children.
  "content"
];

export const PROTECTED_ATTR_NAMES = [
  /^q-/,
  /^n-/,
  /^on-/,
  /^off-/,
  ...PROTECTED_PROP_NAMES.map((p) => new RegExp(`^${camelToDash(p)}$`)),
];

export const PROPS_TO_DEEP_MERGE = ["style"];
