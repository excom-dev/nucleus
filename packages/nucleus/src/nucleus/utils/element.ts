import { camelToDash, CommonLogger, isPojo, isPrimitive } from "../../common";
import { unique } from "../../common/utils";
import {
  DEFAULT_CONFIG,
  PROTECTED_ATTR_NAMES,
  PROTECTED_PROP_NAMES,
} from "../constants";
import { LifecycleConfigMap } from "../lifecycle-configs";
import { NucleusError } from "../nucleus-error";
import type {
  BuiltConfig,
  DefaultPropName,
  EffectorOptions,
  OptsConfig,
  OptsPropConfig,
  PropConfig,
  PropTypeKey,
  RuntimeConfig,
} from "../types";
import { effector } from "./state";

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
): PropConfig => {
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
): RuntimeConfig["renderRoot"] | undefined => {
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

export const createBuiltConfig = (optsConfig: OptsConfig): BuiltConfig => ({
  ...optsConfig,
  reflectDefaultProps: optsConfig.reflectDefaultProps || [],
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

export const createRuntimeConfig = (
  builtConfig: BuiltConfig
): RuntimeConfig => {
  const lifecycles = Object.fromEntries(
    Object.entries({
      ...builtConfig.lifecycles,
      propSet: [
        ...builtConfig.lifecycles!.propSet,
        ...("data" in builtConfig.props
          ? [[["data"], () => ({ emit: ["nucleus-provision"] })]]
          : [null]),
      ].filter(Boolean),
    }).map(([key, value]) => [
      key,
      value.map(([nameArray, fn]) => {
        const conf = LifecycleConfigMap[key];
        const batchNames = unique(conf.batchNames?.(nameArray) || nameArray);
        const opts: EffectorOptions = conf?.effectorOptions?.(nameArray) || {};
        return [batchNames, effector(fn, opts)];
      }),
    ])
  ) as unknown as RuntimeConfig["lifecycles"];
  const allPropNames = [
    ...(lifecycles?.connected || []),
    ...(lifecycles?.adopted || []),
    ...(lifecycles?.disconnected || []),
    ...(lifecycles?.effect || []),
    ...(lifecycles?.propUnset || []),
    ...(lifecycles?.propSet || []),
    ...(lifecycles?.propChanged || []),
  ].flatMap(([names]) => names);
  return {
    ...builtConfig,
    props: Object.fromEntries(
      Object.entries({
        ...builtConfig.props,
        ...Object.keys(DEFAULT_CONFIG.props).reduce((acc, propName) => {
          acc[propName] = initPropConfig(
            propName,
            DEFAULT_CONFIG.props[propName],
            true
          );
          if (
            builtConfig.reflectDefaultProps?.includes(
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
