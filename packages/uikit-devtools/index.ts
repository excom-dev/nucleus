let res, rej;
let promise;

// This function will only import modules in development mode
// If not development mode, those modules will not be included in build
export const importDevtools = (
  fn?: (...args: any[]) => any,
): Promise<any> | void => {
  if (window.location.search?.includes("nq-debug")) {
    if (!promise) {
      promise = new Promise((s, j) => {
        ((res = s), (rej = j));
      });
      Promise.all(
        Object.values(import.meta.glob(["./debug-nucleus", "./painting"])).map(
          (mod) => (mod as any)(),
        ),
      )
        .then((modules) => {
          res(Object.assign({}, ...modules));
        })
        .catch(rej);
    }
    if (fn) {
      promise.then((obj) => fn(obj));
    }
    return promise;
  }
};

export * from "./debug-nucleus";
export * from "./painting";
