import { vi } from "vitest";

export const waitForValue = (val) =>
  new Promise((resolve) => {
    setTimeout(() => {
      resolve(val);
    }, 0);
  });

const _waitFor = ({
  triggerFn,
  waitExtra,
  rejectionTimeout,
  rejectionMessage,
  setterFn,
  cleanupSuccessCb,
  cleanupErrorCb,
}) => {
  let resolve, reject, didFire;
  const listener = (value) => {
    setTimeout(() => {
      if (resolve) {
        didFire = true;
        resolve(value);
      } else {
        listener(value);
      }
    }, waitExtra);
  };
  setterFn?.(listener);
  setTimeout(() => {
    if (!didFire) {
      reject(rejectionMessage);
    }
  }, rejectionTimeout);
  return new Promise((res, rej) => {
    resolve = res;
    reject = rej;
    triggerFn?.();
  })
    .then(() => {
      cleanupSuccessCb(listener);
    })
    .catch((error) => {
      cleanupErrorCb(listener);
      throw error;
    });
};

export const waitForEvent = (
  target,
  eventName,
  eventTriggerFn?,
  waitExtra?
) => {
  return _waitFor({
    triggerFn: eventTriggerFn,
    waitExtra: waitExtra ?? 0,
    rejectionTimeout: 1000,
    rejectionMessage: `Waiting for event "${eventName}" on element \`${target.localName}\` timed out after 1s`,
    setterFn: (listener) => target.addEventListener(eventName, listener),
    cleanupSuccessCb: (listener) =>
      target.removeEventListener(eventName, listener),
    cleanupErrorCb: (listener) =>
      target.removeEventListener(eventName, listener),
  });
};

export const waitForNucleusQueue = (
  target,
  queueName,
  resolveTriggerFn?,
  waitExtra?
) => {
  return _waitFor({
    triggerFn: resolveTriggerFn,
    waitExtra: waitExtra ?? 0,
    rejectionTimeout: 1000,
    rejectionMessage: `Waiting for nucleus promise "${queueName}" on element \`${target.localName}\` timed out after 1s`,
    setterFn: (listener) =>
      target._n_.queueManager
        .getQueue(queueName)
        .onResolved(({ value }) => listener(value)),
    cleanupSuccessCb: () => {},
    cleanupErrorCb: () => {},
  });
};

const getViNamespace = (element) => {
  if (!element._vi_) {
    element._vi_ = {};
  }
  return element._vi_;
};

export const trackListeners = (element) => {
  const nativeAdd = element.addEventListener;
  const nativeRemove = element.removeEventListener;
  const viNamespace = getViNamespace(element);
  if (viNamespace.addEventListener || viNamespace.removeEventListener) {
    throw new Error(
      "trackListeners can only be called once per element. Use the returned array to track listeners."
    );
  }
  viNamespace.allListeners = [];
  const spyAdd = vi
    .spyOn(element, "addEventListener")
    .mockImplementation((type, cb, opts) => {
      viNamespace.allListeners.push([type, cb, opts]);
      nativeAdd.call(element, type, cb, opts);
    });
  const spyRemove = vi
    .spyOn(element, "removeEventListener")
    .mockImplementation((type, cb, opts) => {
      viNamespace.allListeners.splice(
        viNamespace.allListeners.findIndex(
          (l) => l[0] === type && l[1] === cb && l[2] === opts
        ),
        1
      );
      nativeRemove.call(element, type, cb, opts);
    });
  viNamespace.addEventListener = spyAdd;
  viNamespace.removeEventListenerSpy = spyRemove;
};

export const getTrackListeners = (element) => {
  const viNamespace = getViNamespace(element);
  return [...(viNamespace.allListeners || [])];
};

export const clearTrackListeners = (element) => {
  const viNamespace = getViNamespace(element);
  if (viNamespace.addEventListener) {
    viNamespace.addEventListener.mockRestore();
    viNamespace.removeEventListenerSpy.mockRestore();
    delete viNamespace.addEventListener;
    delete viNamespace.removeEventListenerSpy;
  }
};
