export const isNullish = (value: unknown): boolean =>
  [null, undefined].includes(value as any);

export const isPrimitive = (value: unknown): boolean =>
  // @ts-ignore
  ["string", "number", "boolean", "tokens"].includes(value);

export const dashToCamel = (str: string): string =>
  str.replace(/-([a-z])/g, (g) => g[1].toUpperCase());

export const camelToDash = (str: string): string =>
  str.replace(/([A-Z])/g, (g) => `-${g[0].toLowerCase()}`);

export const toArray = <T>(val: T) =>
  (Array.isArray(val) ? val : [val]) as T extends Array<any> ? T : T[];

export const isPojo = (obj: unknown): boolean =>
  !!obj && typeof obj === "object" && obj?.constructor?.name === "Object";

export const deepMerge = <T1 extends object, T2 extends object>(
  target: T1,
  source: T2
): T1 & T2 => {
  const output = Object.assign({}, target);
  Object.keys(source).forEach((key) => {
    if (isPojo(source[key]) && key in target) {
      output[key] = deepMerge(target[key], source[key]);
    } else {
      output[key] = source[key];
    }
  });
  return output as T1 & T2;
};

export const pathJoin = (parts: string[], sep?: string) => {
  const separator = sep || "/";
  parts = parts.map((part, index) => {
    if (index) {
      part = part.replace(new RegExp("^" + separator), "");
    }
    if (index !== parts.length - 1) {
      part = part.replace(new RegExp(separator + "$"), "");
    }
    return part;
  });
  return parts.join(separator);
};

export const tc = (t: () => any): any => {
  try {
    return t();
  } catch (_) {
    return;
  }
};

type Obj = Record<string, any>;
const bulkConvertVal = (val: unknown) => {
  return Array.isArray(val)
    ? val.length + ""
    : val === true
    ? ""
    : val === false
    ? null
    : isNullish(val)
    ? null
    : val + "";
};

const bulkBuildAttrs = (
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

export const objToAttrs = (
  obj: Obj,
  options: {
    lowerCase?: boolean;
    prefix?: string;
  } = { lowerCase: true, prefix: "" }
): Obj => {
  const props = {};
  Object.entries(obj).forEach(([key, val]) => {
    bulkBuildAttrs(props, key, val, options);
  });
  return props;
};

export const wait = (ms: number = 0) =>
  new Promise((resolve) => {
    setTimeout(() => {
      resolve(true);
    }, ms);
  });

export const execWhenReady = (valOrPromise, cb) => {
  if (valOrPromise instanceof Promise) {
    return valOrPromise.then((a) => cb(a));
  } else {
    return cb(valOrPromise);
  }
};

export const isNumber = (n: unknown) => typeof n === "number" && !isNaN(n);

export const unique = <T>(arr: T[]): T[] =>
  arr.filter((v, i, a) => a.indexOf(v) === i);

export const deepClone = <T>(obj: T): T => {
  if (typeof obj !== "object" || obj === null) {
    return obj;
  }
  if (Array.isArray(obj)) {
    return obj.map(deepClone) as T;
  }
  return Object.fromEntries(Object.entries(obj).map(([key, value]) => [key, deepClone(value)])) as T;
};