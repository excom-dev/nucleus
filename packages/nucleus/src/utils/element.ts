import {
  DEFAULT_CONFIG,
  PROTECTED_ATTR_NAMES,
  PROTECTED_PROP_NAMES,
} from "../constants";
import { LifecycleConfigMap } from "../lifecycle-configs";
import { Nucleus } from "../nucleus";
import type { NucleusElement as TNucleusElement } from "../nucleus-element";
import { NucleusError } from "../nucleus-error";
import type {
  BuiltConfig,
  DefaultPropName,
  EffectorOptions,
  OptsConfig,
  OptsPropConfig,
  PropConfig,
  RuntimeConfig,
} from "../types";
import { effector } from "./effect";
import { importDevtools } from "@excom-dev/uikit-devtools";
import {
  camelToDash,
  Converter,
  isNullish,
  isPojo,
  isPrimitiveConstructor,
  PropSerializer,
} from "@excom-dev/uikit-utils";
import { getAttr, setAttr } from "@excom-dev/uikit-utils";
import { deepClone, unique } from "@excom-dev/uikit-utils";

export const isBuiltInElement = (el: HTMLElement): boolean =>
  !!el?.nodeName && !el?.nodeName.includes("-");

const defaultGetProp = (
  element: TNucleusElement,
  propStore: Record<string, unknown>,
  propConfig: PropConfig
) => {
  const validatePropValue = (
    value: unknown,
    { canSetDefault = false }: { canSetDefault: boolean }
  ) => {
    const isTokens = propConfig.type === DOMTokenList;
    // if the value is invalid or nullish, use the default value
    const isValid = (v) => !propConfig.isValid || propConfig.isValid(v);
    if (isNullish(value) || (!isTokens && !isValid(value))) {
      const defaultValue = propConfig.defaultValue();
      if (canSetDefault) {
        // serialization for attrs only happens for setAttr()
        // since defaultValues are only properties, no serializing here
        propStore[propConfig.prop] = propConfig.attr
          ? defaultValue
          : propConfig.serialize(defaultValue);
      }
      return defaultValue;
    }
    if (isTokens) {
      return !propConfig.isValid ? value : (value as string[]).filter(isValid);
    }
    return value;
  };
  if (propStore.hasOwnProperty(propConfig.prop) && propConfig.attr) {
    /*
      This condition is used by some attrs. This is a perf optimization.
      If the attr is in observedAttributes, we store
      it in propStore object (in attributeChangedCallback)
      by passing { canSetDefault: true } to validatePropValue,
      and can therefore pull the value directly from there
      in subsequent reads.
      If it's not, we call getAttribute() and parse it in
      in the second condition.
      TODO determine if it's faster to have all attrs notify
      and read them all from propStore
    */
    return validatePropValue(propStore[propConfig.prop], {
      canSetDefault: true,
    });
  } else if (!propConfig.attr) {
    // prop to prop
    return validatePropValue(
      propConfig.deserialize(propStore[propConfig.prop]),
      { canSetDefault: true }
    );
  } else {
    // attr to prop
    const val = Converter.type(propConfig.type).attr.convert(
      propConfig.deserialize(getAttr(element, propConfig.attr as string))
    );
    return validatePropValue(val, { canSetDefault: false });
  }
};

const defaultSetProp = (
  element: TNucleusElement,
  propStore: Record<string, unknown>,
  propConfig: PropConfig,
  value: unknown
) => {
  const name = propConfig.prop;
  const attrName = propConfig.attr;
  if (attrName) {
    setAttr(
      element,
      attrName,
      // prop to attr
      propConfig.serialize(Converter.type(propConfig.type).prop.convert(value))
    );
  } else {
    // prop to prop
    propStore[name] = propConfig.serialize(value);
    if (
      propConfig.type === Promise ||
      propConfig.type?.prototype instanceof Promise
    ) {
      const queue = element._n_.queueManager.getQueue(name);
      if (queue.state.status !== "pending" || !value) {
        // if replacing/deleting promise, cancel/reset old queue
        queue.reset();
      }
      if (value) {
        queue.settle(value);
      }
    }
  }
};

export const createPropConfig = (
  name: string,
  conf: OptsConfig["props"][string],
  isDefault: boolean = false
): PropConfig => {
  const configuredObject = (
    isPojo(conf) ? conf : { type: conf }
  ) as OptsPropConfig;
  if (!configuredObject.type) {
    throw new NucleusError(
      "Incorrect property config: " + JSON.stringify(name)
    );
  }
  const serializer =
    typeof configuredObject.store === "string"
      ? PropSerializer[configuredObject.store] || PropSerializer.dfault
      : typeof configuredObject.store === "object"
        ? configuredObject.store
        : PropSerializer.dfault;
  const result = {
    prop: name,
    attr: isPrimitiveConstructor(configuredObject.type)
      ? Converter.getAttrName(name)
      : false,
    defaultValue: () =>
      Converter.type(configuredObject.type)?.prop.defaultValue ?? null,
    isValid: configuredObject.isValid ?? null,
    notify: false as const,
    get: defaultGetProp,
    set: defaultSetProp,
    serialize: serializer.serialize,
    deserialize: serializer.deserialize,
    store: configuredObject.store || "default",
    ...configuredObject,
    type: configuredObject.type,
  };
  if (!isDefault && PROTECTED_PROP_NAMES.includes(name)) {
    throw new NucleusError(`Cannot use protected prop name: "${name}"`);
  }
  if (!isDefault && PROTECTED_ATTR_NAMES.some((n) => n.test(result.attr))) {
    throw new NucleusError(`Cannot use protected attr: "${result.attr}"`);
  }
  importDevtools((m) => m.warnConflictingProp(name));

  return result;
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
  methods: optsConfig.methods || [],
  lifecycles: {
    constructed: optsConfig.lifecycles?.constructed || [],
    connected: optsConfig.lifecycles?.connected || [],
    adopted: optsConfig.lifecycles?.adopted || [],
    disconnected: optsConfig.lifecycles?.disconnected || [],
    error: optsConfig.lifecycles?.error || [],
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
    acc[propName] = createPropConfig(
      propName,
      optsConfig.props[propName],
      false
    );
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
    ...(lifecycles?.error || []),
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
          acc[propName] = createPropConfig(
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
      }).map(([key, value]: [string, PropConfig]) => [
        key,
        {
          ...value,
          notify:
            value.notify ||
            (allPropNames.includes(key) ? buildPropNotify(value) : false),
        },
      ])
    ),
    methods: builtConfig.methods.map(([name, fn]) => [name, effector(fn)]),
    lifecycles,
  };
};

function buildPropNotify(propConfig: PropConfig): "attr" | "prop" {
  return propConfig.attr && isPrimitiveConstructor(propConfig.type)
    ? "attr"
    : "prop";
}

export type MergeCustomTypes<T extends { CustomTypes: any }[]> = T extends [
  infer F extends { CustomTypes: any },
  ...infer R extends { CustomTypes: any }[],
]
  ? F["CustomTypes"] & MergeCustomTypes<R>
  : {};

// Extract and merge "Config"
export type MergeConfig<T extends { Config: any }[]> = T extends [
  infer F extends { Config: any },
  ...infer R extends { Config: any }[],
]
  ? F["Config"] & MergeConfig<R>
  : {};

export const compose = <T extends any[]>(inheriting: [...T]) => {
  return Nucleus<MergeCustomTypes<T>, MergeConfig<T>>(
    inheriting
      .map(({ builtConfig }) => deepClone(builtConfig))
      .reduce(
        (acc: BuiltConfig, conf: BuiltConfig) => {
          if (!acc) return conf;
          return {
            ...acc,
            ...conf,
            events: {
              ...acc.events,
              ...conf.events,
            },
            broadcasts: {
              ...acc.broadcasts,
              ...conf.broadcasts,
            },
            props: {
              ...acc.props,
              ...conf.props,
            },
            methods: [...acc.methods, ...conf.methods],
            lifecycles: {
              constructed: [
                ...acc.lifecycles.constructed,
                ...conf.lifecycles.constructed,
              ],
              connected: [
                ...acc.lifecycles.connected,
                ...conf.lifecycles.connected,
              ],
              adopted: [...acc.lifecycles.adopted, ...conf.lifecycles.adopted],
              disconnected: [
                ...acc.lifecycles.disconnected,
                ...conf.lifecycles.disconnected,
              ],
              error: [...acc.lifecycles.error, ...conf.lifecycles.error],
              promiseResolved: [
                ...acc.lifecycles.promiseResolved,
                ...conf.lifecycles.promiseResolved,
              ],
              promiseRejected: [
                ...acc.lifecycles.promiseRejected,
                ...conf.lifecycles.promiseRejected,
              ],
              promiseCancelled: [
                ...acc.lifecycles.promiseCancelled,
                ...conf.lifecycles.promiseCancelled,
              ],
              broadcast: [
                ...acc.lifecycles.broadcast,
                ...conf.lifecycles.broadcast,
              ],
              event: [...acc.lifecycles.event, ...conf.lifecycles.event],
              eventDefault: [
                ...acc.lifecycles.eventDefault,
                ...conf.lifecycles.eventDefault,
              ],
              effect: [...acc.lifecycles.effect, ...conf.lifecycles.effect],
              propUnset: [
                ...acc.lifecycles.propUnset,
                ...conf.lifecycles.propUnset,
              ],
              propSet: [...acc.lifecycles.propSet, ...conf.lifecycles.propSet],
              propChanged: [
                ...acc.lifecycles.propChanged,
                ...conf.lifecycles.propChanged,
              ],
            },
          };
        },
        null as unknown as BuiltConfig
      )
  );
};
