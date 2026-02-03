import { camelToDash } from "@excom-dev/uikit-utils";
import { CommonElement } from "./common-element";
import { EffectMethods } from "./effect-methods";
import type { DefaultConfig } from "./types";

const ALWAYS_IGNORE = [undefined, NaN, 0n];
export const IGNORED_STR_VALUES = [false, 0, ...ALWAYS_IGNORE];
export const IGNORED_NUM_VALUES = [false, "", ...ALWAYS_IGNORE];
export const IGNORED_BOOL_VALUES = [0, "", ...ALWAYS_IGNORE];
export const IGNORED_PROP_VALUES = [0, false, "", ...ALWAYS_IGNORE];
export const IGNORED_FUNC_VALUES = [null, ...IGNORED_PROP_VALUES];
export const IGNORED_EFFECTOR_RESULT = [null, ...IGNORED_PROP_VALUES];
export type IgnoredEffectorResult = void | undefined | null | false | "" | 0;

export const DEFAULT_CONFIG: DefaultConfig = {
  props: {
    isMounted: {
      type: Boolean,
      notify: false,
      attr: false,
    },
    isAdopted: {
      type: Boolean,
      notify: false,
      attr: false,
    },
    wasMounted: {
      type: Boolean,
      notify: false,
      attr: false,
    },
    isMoving: {
      type: Boolean,
      notify: false,
      attr: false,
    },
    renderRoot: {
      type: HTMLElement,
      notify: false,
      attr: false,
    },
  },
};

export const PROTECTED_PROP_NAMES = [
  // NucleusIntern static properties
  "builtConfig",
  "runtimeConfig",
  "connected",
  "constructed",
  "adopted",
  "error",
  "propSet",
  "propUnset",
  "promiseResolved",
  "promiseRejected",
  "promiseCancelled",
  "disconnected",
  "broadcast",
  "event",
  "eventDefault",
  "NucleusElement",
  "CustomElement",
  // NucleusElement instance properties
  "element",
  "ctr",
  "eventListeners",
  "disconnectedEventListeners",
  "broadcastListeners",
  "disconnectedBroadcastListeners",
  "props",
  "queueManager",
  "debug",
  // EffectMethods properties
  ...Object.keys(EffectMethods),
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
  ...Object.keys(DEFAULT_CONFIG.props),
  // Other
  "returns",
  // `content` is too generic to allow. Also, Quark and CSS use this name to render children.
  "content",
];

export const PROTECTED_ATTR_NAMES = [
  /^q-/,
  /^n-/,
  /^on-/,
  /^off-/,
  ...PROTECTED_PROP_NAMES.map((p) => new RegExp(`^${camelToDash(p)}$`)),
];

export const PROPS_TO_DEEP_MERGE = ["style"];
