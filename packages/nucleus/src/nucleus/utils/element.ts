import {
  camelToDash,
  isNullish,
  isPojo,
  isPrimitive,
  LOGGER,
} from "../../common";
import {
  DEFAULT_PROPS,
  PROTECTED_ATTR_NAMES,
  PROTECTED_PROP_NAMES,
} from "../constants";
import { NucleusError } from "../nucleus-error";
import type NucleusInternal from "../nucleus-internal";
import type {
  AnyFunction,
  BuiltConfig,
  BuiltPropConfig,
  Config,
  DefaultPropName,
  KeyedLifecyleCallbacks,
  Obj,
  OptsPropConfig,
  PropTypeKey,
} from "../types";

export const attrToProp = (value: string | null, type: PropTypeKey) => {
  switch (type) {
    case "boolean":
      if (value === null) return false;
      else return "string" === typeof value;
    case "number":
      if (value === null) return value;
      else return Number(value);
    case "string":
      if (value === null) return value;
      else return `${value}`;
    case "tokens":
      if (value === null) return [];
      // TODO perhaps polyfill DOMTokenList instead of array?
      return (value || "")
        .split(" ")
        .map((t) => t.trim())
        .filter((t) => t);
    default:
      if (value === null) return value;
      else return value;
  }
};

export const propToAttr = (value: unknown, type: PropTypeKey) => {
  switch (type) {
    case "boolean":
      return value || typeof value === "string" ? "" : null;
    case "tokens":
      if (Array.isArray(value)) {
        const v = value.filter((v) => v !== "" && !isNullish(v)).join(" ");
        return v ? v : null;
      } else {
        return null;
      }
    case "number":
      return isNullish(value) ? null : value + "";
    case "string":
      return isNullish(value) ? null : value;
    // else remove attribute
    default:
      return null;
  }
};

export const propIsTruthy = (value: unknown, type: PropTypeKey): boolean => {
  switch (type) {
    case "boolean":
      return !!value;
    case "number":
      return !isNullish(value);
    case "string":
      return !isNullish(value) && value !== "";
    case "tokens":
      return Array.isArray(value);
    default:
      return !isNullish(value);
  }
};

export const setAttrFromProp = (
  element: HTMLElement,
  name: string,
  propValue: unknown,
  type: PropTypeKey
) => {
  const attrValue = propToAttr(propValue, type);
  const shouldRemove = isNullish(attrValue);
  const oldVal = element.getAttribute(name);
  // condition might be overkill since this is being done in caller setProp
  if (attrValue !== oldVal) {
    element[shouldRemove ? "removeAttribute" : "setAttribute"](
      name,
      attrValue as string
    );
  }
};

export const isBuiltInElement = (el: HTMLElement): boolean =>
  !!el?.nodeName && !el?.nodeName.includes("-");

export const getLifecycleHandlers = (
  obj: KeyedLifecyleCallbacks,
  name: string
) => {
  return obj[name] ?? [];
};

export const pushPropCallback = <T extends AnyFunction>(
  obj: KeyedLifecyleCallbacks,
  _name: string | string[],
  fn: T
) => {
  const names = Array.isArray(_name) ? _name : [_name];
  names.forEach((name) => {
    if (!obj[name]) {
      obj[name] = [];
    }
    obj[name].push(fn);
  });
};

export const splicePropCallback = (arr, fn) => {
  const index = arr.indexOf(fn);
  if (index !== -1) {
    arr.splice(index, 1);
  }
};

export const removePropCallback = (
  obj: Obj,
  _name: string | string[],
  fn: AnyFunction
) => {
  const names = Array.isArray(_name) ? _name : [_name];
  names.forEach((name) => {
    if (obj[name]) {
      splicePropCallback(obj[name], fn);
    }
  });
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
      LOGGER.warn(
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
      LOGGER.warn(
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
      defaultValue: undefined,
    };
  } else if (isPojo(conf)) {
    return {
      type: conf.type,
      prop: name,
      attr: determineAttrNameFromProp(name, null, conf, isDefault),
      notify: conf.notify ?? conf.type !== "effector",
      eagerHandlers: conf.eagerHandlers ?? false,
      defaultValue: conf.defaultValue ?? undefined,
    };
  } else {
    throw new NucleusError(
      "Incorrect property config: " + JSON.stringify(name)
    );
  }
};

export const buildRenderRootConfig = (
  renderRootConfig?: Config["renderRoot"]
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

export const buildConfig = (config: Config): BuiltConfig => ({
  ...config,
  renderRoot: buildRenderRootConfig(config.renderRoot),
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
    console.warn(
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
    console.warn(
      `Nucleus warning: It is recommended that custom attributes do not start with \`data-\` or \`aria-\` to prevent unexpected behavior on those attributes getters/setters/serialization. Element \`${
        internal.config.tag
      }\` has configured these attributes: ${getDataAndAriaAttrs
        .map((f) => `[${f}]`)
        .join(", ")}.`
    );
  }
};
