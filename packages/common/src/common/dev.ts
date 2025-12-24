let res, rej;
let promise;

// This function will only import modules in development mode
// If not development mode, those modules will not be included in build
export const importDev = (
  fn?: (...args: any[]) => any
): Promise<any> | void => {
  if (typeof window !== 'undefined' && window.location.search?.includes("nq-debug")) {
    if (!promise) {
      promise = new Promise((s, j) => {
        (res = s), (rej = j);
      });
      Promise.all(
        // @ts-ignore
        Object.values(import.meta.glob(["./*", , "!./index"])).map((mod) =>
          (mod as any)()
        )
      ).then((modules) => {
        res(Object.assign({}, ...modules));
      });
    }
    if (fn) {
      promise.then((obj) => fn(obj));
    }
    return promise;
  }
};