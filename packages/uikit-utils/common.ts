type Falsy = false | 0 | "" | null | undefined;

export const toArray = <T>(val: T) =>
  (Array.isArray(val) ? val : [val]) as T extends Array<any> ? T : T[];

export const isPojo = (obj: unknown): boolean => {
  if (!obj || typeof obj !== "object") return false;
  const proto = Object.getPrototypeOf(obj);
  return proto === Object.prototype || proto === null;
};

export const deepMerge = <T extends object>(...objects: (T | Falsy)[]): T => {
  return objects.reduce<T>((acc, source) => {
    if (!source) return acc;
    const output = Object.assign({}, acc);
    Object.keys(source).forEach((key) => {
      if (isPojo(source[key]) && key in acc) {
        output[key] = deepMerge(acc[key], source[key]);
      } else {
        output[key] = source[key];
      }
    });
    return output;
  }, {} as T);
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

export const deleteUndefined = <T extends Record<string, any>>(
  obj: T,
  opts?: { nested?: boolean }
): T => {
  Object.keys(obj).forEach((key) => {
    if (obj[key] === undefined) {
      delete obj[key];
    } else if (opts?.nested && isPojo(obj[key])) {
      deleteUndefined(obj[key], opts);
    }
  });
  return obj;
};

export const unique = <T>(arr: T[]): T[] =>
  arr.filter((v, i, a) => a.indexOf(v) === i);

export const deepClone = <T>(obj: T): T => {
  if (typeof obj !== "object" || obj === null) {
    return obj;
  }
  if (Array.isArray(obj)) {
    return obj.map(deepClone) as T;
  }
  return Object.fromEntries(
    Object.entries(obj).map(([key, value]) => [key, deepClone(value)])
  ) as T;
};

export class WeakArray<T extends WeakKey> extends Array<WeakRef<T> | T> {
  constructor(...items: T[]) {
    super(
      ...items.map((item) => {
        // if item is not an object, return it
        if (typeof item !== "object" || item === null) {
          return item;
        }
        return new WeakRef(item);
      })
    );
  }
  deref(): T[] {
    const result: T[] = [];
    for (const item of this) {
      const value = item instanceof WeakRef ? item.deref() : item;
      if (value !== undefined) result.push(value);
    }
    return result;
  }
  get [Symbol.toStringTag]() {
    return "WeakArray";
  }
  static get [Symbol.species]() {
    return Array;
  }
}

type Unwrap<T> =
  T extends WeakRef<infer U> ? U : T extends { deref(): infer U } ? U : never;

type UnwrapTuple<T extends readonly unknown[]> = {
  [K in keyof T]: Unwrap<T[K]>;
};
type DiRef = WeakRef<WeakKey> | WeakArray<WeakKey>;

function _di<T extends readonly DiRef[], R>(
  refs: [...T],
  cb: (...args: UnwrapTuple<T>) => R,
  opts: { optional: boolean; method: "apply" }
): R | undefined;
function _di<T extends readonly DiRef[], R>(
  refs: [...T],
  cb: (...args: UnwrapTuple<T>) => R,
  opts: { optional: boolean; method: "bind" }
): (() => R) | undefined;
function _di<T extends readonly DiRef[], R>(
  refs: [...T],
  cb: (...args: UnwrapTuple<T>) => R,
  opts: { optional: boolean; method: "apply" | "bind" }
): R | undefined | (() => R) {
  const wrapper = () => {
    const objs = refs.map((r) => r?.deref());
    if (opts.optional || objs.every((r) => r)) {
      return cb.apply(this, objs as UnwrapTuple<T>);
    }
  };
  return opts.method === "apply" ? wrapper() : wrapper;
}
export const di = {
  apply: <T extends readonly DiRef[], R>(
    refs: [...T],
    cb: (...args: UnwrapTuple<T>) => R,
    opts?: { optional?: boolean }
  ): R | undefined =>
    _di(refs, cb, { optional: opts?.optional ?? false, method: "apply" }),

  bind: <T extends readonly DiRef[], R>(
    refs: [...T],
    cb: (...args: UnwrapTuple<T>) => R,
    opts?: { optional?: boolean }
  ): (() => R) | undefined =>
    _di(refs, cb, { optional: opts?.optional ?? false, method: "bind" }),
};
