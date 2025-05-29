import type { DefaultPropsConfig } from "./nucleus-types";

export const PROPS_TO_DEEP_MERGE = ["style"];

export const PROTECTED_PROP_NAMES = ["NucleusInternal", "_n_", "_q_", "returns"];
export const PROTECTED_ATTR_NAMES = ["did-on-connected", "n-debug-state"];

export const DEFAULT_PROPS: DefaultPropsConfig = {
  didOnConnected: {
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
