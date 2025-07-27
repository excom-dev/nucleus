import { camelToDash, isPojo, isPrimitive, CommonLogger } from "../../common";
import {
  DEFAULT_PROPS,
  PROTECTED_ATTR_NAMES,
  PROTECTED_PROP_NAMES,
} from "../constants";
import { NucleusError } from "../nucleus-error";
import type NucleusInternal from "../nucleus-internal";
import type {
  BuiltConfig,
  BuiltPropConfig,
  OptsConfig,
  DefaultPropName,
  KeyedLifecyleCallbacks,
  OptsPropConfig,
  PropTypeKey,
} from "../types";

export const isBuiltInElement = (el: HTMLElement): boolean =>
  !!el?.nodeName && !el?.nodeName.includes("-");

export const getLifecycleHandlers = (
  obj: KeyedLifecyleCallbacks,
  name: string
) => {
  return obj[name] ?? [];
};

export const cloneCbStruct = <
  T extends Function[],
  R extends Record<string, Function[]>
>(
  o: T | R
) => {
  if (Array.isArray(o)) {
    return [...o] as T;
  } else {
    const clone = {};
    Object.entries(o).forEach(([key, value]) => {
      clone[key] = [...value];
    });
    return clone as R;
  }
};

export const determineAttrNameFromProp = (
  name: string,
  confStr: string | null,
  confObj: OptsPropConfig | null,
  isDefault: boolean = false
): false | string => {
  let attrVal;
  if (confStr) {
    const isPrim = isPrimitive(confStr);
    attrVal = isPrim ? camelToDash(name) : false;
  } else {
    if (confObj?.attr === false || typeof confObj?.attr === "string") {
      return confObj.attr;
    } else {
      const isPrim = isPrimitive(confObj?.type);
      attrVal = isPrim ? camelToDash(name) : false;
    }
  }
  if (
    !isDefault &&
    PROTECTED_ATTR_NAMES.some((protectedName) => protectedName.test(attrVal))
  ) {
    throw new NucleusError(
      `Cannot use protected attribute: "${attrVal?.toString()}"`
    );
  }
  if (import.meta.env.DEV) {
    const dummyElement = document.createElement("div");
    if (name in dummyElement) {
      CommonLogger.warn(
        `Overriding existing attribute "${name}". Hope you know what you're doing!`
      );
    }
  }
  return attrVal;
};

export const buildPropConfig = (
  name: string,
  conf: PropTypeKey | OptsPropConfig,
  isDefault: boolean = false
): BuiltPropConfig => {
  if (!isDefault && PROTECTED_PROP_NAMES.includes(name)) {
    throw new NucleusError(`Cannot use protected prop name: "${name}"`);
  }
  if (import.meta.env.DEV) {
    const dummyElement = document.createElement("div");
    if (name in dummyElement) {
      CommonLogger.warn(
        `Overriding existing property "${name}". Hope you know what you're doing!`
      );
    }
  }
  if (typeof conf === "string") {
    return {
      type: conf,
      prop: name,
      attr: determineAttrNameFromProp(name, conf, null, isDefault),
      notify: conf !== "effector",
      eagerHandlers: false,
      defaultValue: null,
    };
  } else if (isPojo(conf)) {
    return {
      type: conf.type,
      prop: name,
      attr: determineAttrNameFromProp(name, null, conf, isDefault),
      notify: conf.notify ?? conf.type !== "effector",
      eagerHandlers: conf.eagerHandlers ?? false,
      defaultValue: conf.defaultValue ?? null,
    };
  } else {
    throw new NucleusError(
      "Incorrect property config: " + JSON.stringify(name)
    );
  }
};

export const buildRenderRootConfig = (
  renderRootConfig?: OptsConfig["renderRoot"]
): BuiltConfig["renderRoot"] | undefined => {
  if (renderRootConfig) {
    const isShadow = ["open", "closed"].includes(
      renderRootConfig.shadow as string
    );
    return {
      tag: renderRootConfig.tag || "div",
      shadow: isShadow ? renderRootConfig.shadow : undefined,
      defaultSlots: renderRootConfig.defaultSlots ?? isShadow,
    };
  }
};

export const buildConfig = (config: OptsConfig): BuiltConfig => ({
  ...config,
  renderRoot: buildRenderRootConfig(config.renderRoot),
  events: config.events || {},
  broadcasts: config.broadcasts || {},
  props: {
    ...Object.keys(DEFAULT_PROPS).reduce((acc, propName) => {
      acc[propName] = buildPropConfig(propName, DEFAULT_PROPS[propName], true);
      if (config.reflectDefaultProps?.includes(propName as DefaultPropName)) {
        acc[propName].attr = camelToDash(propName);
      }
      return acc;
    }, {}),
    ...Object.keys(config.props || {}).reduce((acc, propName) => {
      acc[propName] = buildPropConfig(propName, config.props[propName], false);
      return acc;
    }, {}),
  },
});

export const warnNonDashedAttrs = (internal: NucleusInternal["subClass"]) => {
  const getNonDashedAttrs = Object.values(internal.config.props)
    .map((p) => p.attr)
    .filter((attr) => attr && !attr.includes("-"));
  if (getNonDashedAttrs.length > 0) {
    CommonLogger.warn(
      `Nucleus warning: It is recommended that custom attributes contain dashes to prevent clashes with current or future native attributes. Element \`${
        internal.config.tag
      }\` has configured these non-dashed attributes: ${getNonDashedAttrs
        .map((f) => `[${f}]`)
        .join(", ")}.`
    );
  }
};

export const warnDataAndAriaAttrs = (internal: NucleusInternal["subClass"]) => {
  const getDataAndAriaAttrs = Object.values(internal.config.props)
    .map((p) => p.attr)
    .filter(
      (attr) => attr && (attr.startsWith("data-") || attr.startsWith("aria-"))
    );

  if (getDataAndAriaAttrs.length > 0) {
    CommonLogger.warn(
      `Nucleus warning: It is recommended that custom attributes do not start with \`data-\` or \`aria-\` to prevent unexpected behavior on those attributes getters/setters/serialization. Element \`${
        internal.config.tag
      }\` has configured these attributes: ${getDataAndAriaAttrs
        .map((f) => `[${f}]`)
        .join(", ")}.`
    );
  }
};

export const stripDefaultsFromConfig = (
  config: OptsConfig | BuiltConfig
): OptsConfig => {
  // TODO: determine better .extend() strategy. This is a temporary solution.
  const strippedConfig: OptsConfig = {
    ...config,
    props: Object.entries(config.props || {}).reduce((acc, [key, value]) => {
      if (!DEFAULT_PROPS[key]) {
        acc[key] = value;
      }
      return acc;
    }, {}),
  };
  return strippedConfig;
};
