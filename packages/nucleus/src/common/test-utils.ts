export const waitForEvent = (target, eventName, eventTriggerFn?) => {
  let resolve, reject, didFire;
  const listener = (event) => {
    setTimeout(() => {
      if (resolve) {
        didFire = true;
        resolve(event);
      } else {
        listener(event);
      }
    }, 0);
  };
  target.addEventListener(eventName, listener);
  setTimeout(() => {
    if (!didFire) {
      reject(
        `Waiting for event "${eventName}" on element \`${target.localName}\` timed out after 1s`
      );
    }
  }, 1000);
  return new Promise((res, rej) => {
    resolve = res;
    reject = rej;
    eventTriggerFn?.();
  }).then(() => {
    target.removeEventListener(eventName, listener);
  }).catch((error) => {
    target.removeEventListener(eventName, listener);
    throw error;
  })
};
