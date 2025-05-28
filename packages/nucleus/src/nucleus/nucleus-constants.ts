import type { DefaultPropsConfig } from "./nucleus-types";
// TODO temporary variable
export const ENV = "development";

export const PROPS_TO_DEEP_MERGE = ["style"];

export const PROTECTED_PROP_NAMES = ["root", "NucleusInternal", "_n_", "_q_", "returns"];
export const PROTECTED_ATTR_NAMES = ["did-on-connected"];

export const DEFAULT_PROPS: DefaultPropsConfig = {
  didOnConnected: {
    type: "boolean",
    notify: false,
    attr: false,
  },
};
