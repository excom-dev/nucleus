import { camelToDash, isPojo, isPrimitive, CommonLogger } from "../../common";
import {
  DEFAULT_CONFIG,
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
  OptsPropConfig,
  PropTypeKey,
  EffectorOptions,
} from "../types";
import { effector } from "./state";
import { LifecycleConfigMap } from "../lifecycle-configs";
import { unique } from "../../common/utils";

export const isBuiltInElement = (el: HTMLElement): boolean =>
  !!el?.nodeName && !el?.nodeName.includes("-");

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

export const initPropConfig = (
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
      defaultValue: null,
    };
  } else if (isPojo(conf)) {
    return {
      type: conf.type,
      prop: name,
      attr: determineAttrNameFromProp(name, null, conf, isDefault),
      notify: conf.notify ?? conf.type !== "effector",
      defaultValue: conf.defaultValue ?? null,
    };
  } else {
    throw new NucleusError(
      "Incorrect property config: " + JSON.stringify(name)
    );
  }
};

export const initRenderRootConfig = (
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

export const initConfig = (optsConfig: OptsConfig): BuiltConfig => ({
  ...optsConfig,
  renderRoot: initRenderRootConfig(optsConfig.renderRoot),
  events: optsConfig.events || {},
  broadcasts: optsConfig.broadcasts || {},
  lifecycles: {
    constructed: optsConfig.lifecycles?.constructed || [],
    connected: optsConfig.lifecycles?.connected || [],
    adopted: optsConfig.lifecycles?.adopted || [],
    disconnected: optsConfig.lifecycles?.disconnected || [],
    promiseResolved: optsConfig.lifecycles?.promiseResolved || [],
    promiseRejected: optsConfig.lifecycles?.promiseRejected || [],
    promiseCancelled: optsConfig.lifecycles?.promiseCancelled || [],
    broadcast: optsConfig.lifecycles?.broadcast || [],
    event: optsConfig.lifecycles?.event || [],
    eventDefault: optsConfig.lifecycles?.eventDefault || [],
    effect: optsConfig.lifecycles?.effect || [],
    propUnset: optsConfig.lifecycles?.propUnset || [],
    propSet: optsConfig.lifecycles?.propSet || [],
    propChanged: optsConfig.lifecycles?.propChanged || [],
  },
  props: Object.keys(optsConfig.props || {}).reduce((acc, propName) => {
    acc[propName] = initPropConfig(propName, optsConfig.props[propName], false);
    return acc;
  }, {}),
});

export const buildRuntimeConfig = (optsConfig: OptsConfig): BuiltConfig => {
  const lifecycles = Object.fromEntries(
    Object.entries({
      ...optsConfig.lifecycles,
      propSet: [
        ...optsConfig.lifecycles!.propSet,
        ...("data" in optsConfig.props
          ? [[["data"], () => ({ emit: ["nucleus-provision"] })]]
          : [null]),
      ].filter(Boolean),
    }).map(([key, value]) => [
      key,
      value.map(([nameArray, fn, _]) => {
        const conf = LifecycleConfigMap[key];
        const batchNames = unique(conf.batchNames?.(nameArray) || nameArray);
        const opts: EffectorOptions = conf?.effectorOptions?.(nameArray) || {};
        return [batchNames, effector(fn, opts)];
      }),
    ])
  ) as unknown as BuiltConfig["lifecycles"];
  const allPropNames = [
    ...(lifecycles?.effect || []),
    ...(lifecycles?.propUnset || []),
    ...(lifecycles?.propSet || []),
    ...(lifecycles?.propChanged || []),
  ].flatMap(([names]) => names);
  return {
    ...optsConfig,
    props: Object.fromEntries(
      Object.entries({
        ...optsConfig.props,
        ...Object.keys(DEFAULT_CONFIG.props).reduce((acc, propName) => {
          acc[propName] = initPropConfig(
            propName,
            DEFAULT_CONFIG.props[propName],
            true
          );
          if (
            optsConfig.reflectDefaultProps?.includes(
              propName as DefaultPropName
            )
          ) {
            acc[propName].attr = camelToDash(propName);
          }
          return acc;
        }, {}),
      }).map(([key, value]) => [
        key,
        { ...value, notify: allPropNames.includes(key) },
      ])
    ),
    lifecycles,
  };
};

export const warnNonDashedAttrs = (internal: NucleusInternal["ctr"]) => {
  const getNonDashedAttrs = Object.values(internal.optsConfig.props)
    .map((p) => p.attr)
    .filter((attr) => attr && !attr.includes("-"));
  if (getNonDashedAttrs.length > 0) {
    CommonLogger.warn(
      `Nucleus warning: It is recommended that custom attributes contain dashes to prevent clashes with current or future native attributes. Element \`${
        internal.optsConfig.tag
      }\` has configured these non-dashed attributes: ${getNonDashedAttrs
        .map((f) => `[${f}]`)
        .join(", ")}.`
    );
  }
};

export const warnDataAndAriaAttrs = (internal: NucleusInternal["ctr"]) => {
  const getDataAndAriaAttrs = Object.values(internal.optsConfig.props)
    .map((p) => p.attr)
    .filter(
      (attr) => attr && (attr.startsWith("data-") || attr.startsWith("aria-"))
    );

  if (getDataAndAriaAttrs.length > 0) {
    CommonLogger.warn(
      `Nucleus warning: It is recommended that custom attributes do not start with \`data-\` or \`aria-\` to prevent unexpected behavior on those attributes getters/setters/serialization. Element \`${
        internal.optsConfig.tag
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
      if (!DEFAULT_CONFIG.props[key]) {
        acc[key] = value;
      }
      return acc;
    }, {}),
  };
  return strippedConfig;
};
