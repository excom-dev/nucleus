export const waitForEvent = (target, eventName, eventTriggerFn?) => {
  let resolve;
  const listener = (event) => {
    setTimeout(() => {
      if (resolve) {
        resolve(event);
      } else {
        listener(event);
      }
    }, 0);
  };
  target.addEventListener(eventName, listener);
  return new Promise((r) => {
    resolve = r;
    eventTriggerFn?.();
  }).then(() => {
    target.removeEventListener(eventName, listener);
  });
};
