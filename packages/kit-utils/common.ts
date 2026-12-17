type Falsy = false | 0 | "" | null | undefined;

/** @internal */
export const _toArray = <T>(val: T) =>
  (Array.isArray(val) ? val : [val]) as T extends Array<any> ? T : T[];

/** @internal */
export const _isPojo = (obj: unknown): boolean => {
  if (!obj || typeof obj !== "object") return false;
  const proto = Object.getPrototypeOf(obj);
  return proto === Object.prototype || proto === null;
};

/** @internal */
export const _deepMerge = <T extends object>(...objects: (T | Falsy)[]): T => {
  return objects.reduce<T>((acc, source) => {
    if (!source) return acc;
    const output = Object.assign({}, acc);
    Object.keys(source).forEach((key) => {
      if (_isPojo(source[key]) && key in acc) {
        output[key] = _deepMerge(acc[key], source[key]);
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

/** @internal */
export const _tc = (t: () => any): any => {
  try {
    return t();
  } catch (_) {
    return;
  }
};

/** @internal */
export const _wait = (ms: number = 0) =>
  new Promise((resolve) => {
    setTimeout(() => {
      resolve(true);
    }, ms);
  });

/** @internal */
export const _execWhenReady = (valOrPromise, cb) => {
  if (valOrPromise instanceof Promise) {
    return valOrPromise.then((a) => cb(a));
  } else {
    return cb(valOrPromise);
  }
};

/** Coerce a value or already-pending Promise to a Promise. */
export const wrapInPromise = <T>(valOrPromise: T | Promise<T>): Promise<T> => {
  return valOrPromise instanceof Promise
    ? valOrPromise
    : Promise.resolve(valOrPromise);
};

/** @internal */
export const _isNumber = (n: unknown) => typeof n === "number" && !isNaN(n);

/**
 * Deterministic 53-bit string hash (cyrb53), base 36. Same value in every
 * engine: it reads UTF-16 code units, so server and browser agree.
 * @internal
 */
export const _hashString = (text: string): string => {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 =
    Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^
    Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 =
    Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^
    Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
};

/** @internal */
export const _deleteUndefined = <T extends Record<string, any>>(
  obj: T,
  opts?: { nested?: boolean }
): T => {
  Object.keys(obj).forEach((key) => {
    if (obj[key] === undefined) {
      delete obj[key];
    } else if (opts?.nested && _isPojo(obj[key])) {
      _deleteUndefined(obj[key], opts);
    }
  });
  return obj;
};

/** @internal */
export const _unique = <T>(arr: T[]): T[] =>
  arr.filter((v, i, a) => a.indexOf(v) === i);

/** @internal */
export const _deepClone = <T>(obj: T): T => {
  if (typeof obj !== "object" || obj === null) {
    return obj;
  }
  if (Array.isArray(obj)) {
    return obj.map(_deepClone) as T;
  }
  return Object.fromEntries(
    Object.entries(obj).map(([key, value]) => [key, _deepClone(value)])
  ) as T;
};

type Unwrap<T> =
  T extends WeakRef<infer U> ? U : T extends { deref(): infer U } ? U : never;

type UnwrapTuple<T extends readonly unknown[]> = {
  [K in keyof T]: Unwrap<T[K]>;
};
type DiRef = WeakRef<WeakKey>;

function diCall<T extends readonly DiRef[], R>(
  refs: [...T],
  cb: (...args: UnwrapTuple<T>) => R,
  opts: { optional: boolean; method: "apply" }
): R | undefined;
function diCall<T extends readonly DiRef[], R>(
  refs: [...T],
  cb: (...args: UnwrapTuple<T>) => R,
  opts: { optional: boolean; method: "bind" }
): (() => R) | undefined;
function diCall<T extends readonly DiRef[], R>(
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
/** @internal */
export const _di = {
  apply: <T extends readonly DiRef[], R>(
    refs: [...T],
    cb: (...args: UnwrapTuple<T>) => R,
    opts?: { optional?: boolean }
  ): R | undefined =>
    diCall(refs, cb, { optional: opts?.optional ?? false, method: "apply" }),

  bind: <T extends readonly DiRef[], R>(
    refs: [...T],
    cb: (...args: UnwrapTuple<T>) => R,
    opts?: { optional?: boolean }
  ): (() => R) | undefined =>
    diCall(refs, cb, { optional: opts?.optional ?? false, method: "bind" }),
};

export type JsonSafeSerializer = (value: any) => any;

const JSON_SAFE_SERIALIZERS: Record<string, JsonSafeSerializer> = {
  function: () => "<Function>",
  bigint: (value) => String(value),
  symbol: (value) => String(value),
  WeakRef: () => "<WeakRef>",
  Node: (value: Node) => `<${value?.constructor?.name || value?.nodeType}>`,
  Element: (value: Element) =>
    `<${value?.constructor?.name || value?.nodeName}>`,
  UnknownObject: (value) => `<${value?.constructor?.name}>`,
  Circular: () => "<Circular>",
  Failed: () => "<Failed>",
};

/**
 * Deep JSON-safe clone. Non-POJOs are replaced via serializers (defaults or
 * overrides). Useful for DevTools / structured-clone boundaries.
 * @internal
 */
export const _toJsonSafe = (
  value: unknown,
  _serializers: Record<string, JsonSafeSerializer> = {}
): unknown => {
  const serializers = { ...JSON_SAFE_SERIALIZERS, ..._serializers };
  const seen = new WeakSet<object>();
  const replace = (v: unknown): unknown => {
    if (typeof v === "function") return serializers.function(v);
    if (typeof v === "bigint") return serializers.bigint(v);
    if (typeof v === "symbol") return serializers.symbol(v);
    if (v instanceof Element) return serializers.Element(v);
    if (v instanceof Node) return serializers.Node(v);
    if (v && typeof v === "object") {
      if (seen.has(v as object)) return serializers.Circular(v);
      const ctorName = (v as object).constructor?.name;
      if (ctorName && ctorName in serializers) {
        // Re-run discrimination on serializer output (e.g. WeakRef → Element).
        return replace(serializers[ctorName](v));
      }
      if (!Array.isArray(v) && !_isPojo(v)) {
        return serializers.UnknownObject(v);
      }
      seen.add(v as object);
    }
    return v;
  };
  try {
    return JSON.parse(JSON.stringify(value, (_key, v) => replace(v)));
  } catch {
    return serializers.Failed(value);
  }
};

/** @internal */
export const _deepCompare = (a: unknown, b: unknown): boolean => {
  if (Object.is(a, b)) return true;
  if (
    a == null ||
    b == null ||
    typeof a !== "object" ||
    typeof b !== "object"
  ) {
    return false;
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((v, i) => _deepCompare(v, b[i]))
    );
  }
  // Class instances / non-POJOs: reference equality only (=== via Object.is above).
  if (!_isPojo(a) || !_isPojo(b)) return false;
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  return (
    aKeys.length === bKeys.length &&
    aKeys.every(
      (key) =>
        Object.hasOwn(b, key) &&
        _deepCompare(
          (a as Record<string, unknown>)[key],
          (b as Record<string, unknown>)[key]
        )
    )
  );
};
