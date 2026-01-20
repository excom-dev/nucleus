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

// unused
// export const cancelIdleCb = (id: number) => {
//   if (window.cancelIdleCallback) {
//     window.cancelIdleCallback(id);
//   } else {
//     clearTimeout(id);
//   }
// };
