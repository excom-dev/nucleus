import { PROPS_TO_DEEP_MERGE } from "./nucleus-constants";
import type { Obj, PropConstructor } from "./nucleus-types";

export const isNullish = (value: unknown): boolean =>
  // @ts-ignore
  [null, undefined].includes(value);

export const capitalize = (t: string = ""): string =>
  t.charAt(0).toUpperCase() + t.slice(1);

export const tc = (t: () => any): any => {
  try {
    return t();
  } catch (_) {
    return;
  }
};

export const attrToProp = (value: string | null, type: PropConstructor) => {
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

export const propToAttr = (_value: unknown, type: PropConstructor) => {
  switch (type) {
    case "boolean":
      return _value || typeof _value === "string" ? "" : null;
    case "tokens":
      if (Array.isArray(_value)) {
        const value = _value.filter((v) => v !== "" && !isNullish(v)).join(" ");
        return value ? value : null;
      } else {
        return null;
      }
    case "number":
      return isNullish(_value) ? null : _value + "";
    case "string":
      return isNullish(_value) ? null : _value;
    // else remove attribute
    default:
      return null;
  }
};

export const setAttrFromProp = (
  element: HTMLElement,
  name: string,
  _value: unknown,
  type: PropConstructor
) => {
  const value = propToAttr(_value, type);
  const shouldRemove = isNullish(value);
  const oldVal = element.getAttribute(name);
  // condition might be overkill since this is being done in caller setProp
  if (value !== oldVal) {
    element[shouldRemove ? "removeAttribute" : "setAttribute"](
      name,
      value as string
    );
  }
};

const bulkConvertVal = (val: unknown) => {
  return Array.isArray(val)
    ? val.length + ""
    : val === true
    ? ""
    : val === false
    ? undefined
    : val + "";
};

const bulkSetAttrs = (
  result: Obj,
  key: string,
  value: Obj,
  { prefix, lowerCase }: { prefix?: string; lowerCase?: boolean }
): void => {
  const method = lowerCase ? "toLowerCase" : "toString";
  if (value?.constructor === Object) {
    Object.entries(value).forEach(([k, v]) => {
      result[`${prefix}${key[method]()}-${k}`] = bulkConvertVal(v);
    });
  } else {
    result[`${prefix}${key[method]()}`] = bulkConvertVal(value);
  }
};

export const objToProps = (
  obj: Obj,
  options: {
    lowerCase?: boolean;
    prefix?: string;
  } = { lowerCase: true, prefix: "" }
): Obj => {
  const props = {};
  Object.entries(obj).forEach(([key, val]) => {
    bulkSetAttrs(props, key, val, options);
  });
  return props;
};

export const isPojo = (obj: unknown): boolean => {
  const type = typeof obj;
  return !!obj && type === "object" && obj.constructor?.name === "Object";
};

export const isBuiltInElement = (el: HTMLElement): boolean =>
  !!el?.nodeName && !el?.nodeName.includes("-");
