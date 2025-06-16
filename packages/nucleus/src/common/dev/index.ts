let promise;

// This function will only import modules in development mode
// If not development mode, those modules will not be included in build
export const importDev = (fn: (...args: any[]) => any) => {
  if (import.meta.env.DEV) {
    if (!promise) {
      promise = Promise.all(
        // @ts-ignore
        Object.values(import.meta.glob(["./*", , "!./index"])).map((mod) =>
          mod()
        )
      );
    }
    promise.then((modules) => {
      fn(Object.assign({}, ...modules));
    });
  }
};
