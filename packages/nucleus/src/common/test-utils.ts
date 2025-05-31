import { vi } from "vitest";

export const waitForValue = (val) =>
  new Promise((resolve) => {
    setTimeout(() => {
      resolve(val);
    }, 0);
  });

export const waitForEvent = (target, eventName, eventTriggerFn?, timeout?) => {
  let resolve, reject, didFire;
  const listener = (event) => {
    setTimeout(() => {
      if (resolve) {
        didFire = true;
        resolve(event);
      } else {
        listener(event);
      }
    }, timeout || 0);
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
  })
    .then(() => {
      target.removeEventListener(eventName, listener);
    })
    .catch((error) => {
      target.removeEventListener(eventName, listener);
      throw error;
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

export const createElement = (tagName, props = {}, children = []) => {
  const element = document.createElement(tagName);
  Object.entries(props).forEach(([key, value]) => {
    element[key] = value;
  });
  children.forEach((child) => {
    if (typeof child === "string") {
      element.appendChild(document.createTextNode(child));
    } else {
      element.appendChild(child);
    }
  });
  return element;
};
