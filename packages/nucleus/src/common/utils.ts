export const toArray = <T>(val: T) =>
  (Array.isArray(val) ? val : [val]) as T extends Array<any> ? T : T[];

export const isPojo = (obj: unknown): boolean => {
  if (!obj || typeof obj !== "object") return false;
  const proto = Object.getPrototypeOf(obj);
  return proto === Object.prototype || proto === null;
};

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
  return Object.fromEntries(
    Object.entries(obj).map(([key, value]) => [key, deepClone(value)])
  ) as T;
};

export const requestIdleCb = (
  cb: (arg?: { didTimeout: boolean; timeRemaining: () => number }) => void,
  fallbackDelay: number = 1
) => {
  if (window.requestIdleCallback) {
    return window.requestIdleCallback(cb);
  } else {
    const start = Date.now();
    return setTimeout(() => {
      cb({
        didTimeout: false,
        timeRemaining: () => Math.max(0, 50 - (Date.now() - start)),
      });
    }, fallbackDelay);
  }
};

export const cancelIdleCb = (id: number) => {
  if (window.cancelIdleCallback) {
    window.cancelIdleCallback(id);
  } else {
    clearTimeout(id);
  }
};
