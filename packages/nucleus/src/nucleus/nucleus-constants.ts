import type { PropsConfig } from "./nucleus-types";
// TODO temporary variable
export const ENV = "development";

export const PROPS_TO_DEEP_MERGE = [];

export const PROTECTED_PROP_NAMES = ["mirror", "NucleusInternal", "_n_"];

export const DEFAULT_PROPS: PropsConfig = {
  isConnectedlasdf: {
    type: "boolean",
    notify: true,
    attr: false,
  },
  hasBeenConnected: {
    type: "boolean",
    notify: true,
    attr: false,
  },
};
