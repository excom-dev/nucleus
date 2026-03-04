/// <reference types="@open-wc/semantic-dom-diff" />

export * from "@open-wc/semantic-dom-diff";
export * from "vitest";
import { vi } from "vitest";

declare global {
  namespace Chai {
    interface Assertion {
      equalTag(
        expected: string,
        options?: import("@open-wc/semantic-dom-diff/get-diffable-html").DiffOptions
      ): void;
    }
  }
}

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

const getViNamespace = (element) => {
  if (!element._vi_) {
    element._vi_ = {};
  }
  return element._vi_;
};

export const trackListeners = (vi, element) => {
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

export const wait = (ms: number = 0) =>
  new Promise((resolve) => {
    setTimeout(() => {
      resolve(true);
    }, ms);
  });

export const fixture = <T>(html: string): T => {
  const el = document.createElement("div");
  el.innerHTML = html;
  document.body.appendChild(el);
  return el.firstElementChild as T;
};

export const HTTP_STATUS_TEXT = {
  200: "OK",
  400: "Bad Request",
  401: "Unauthorized",
  403: "Forbidden",
  404: "Not Found",
  500: "Internal Server Error",
};

type PartialRes = Partial<Response>;
export const spyFetch = (_res: PartialRes | (() => PartialRes), ms = 0) =>
  vi.spyOn(globalThis, "fetch").mockImplementation(
    () =>
      new Promise((resolve) =>
        setTimeout(() => {
          const r = typeof _res === "function" ? _res() : _res;
          const response = new Response(r.body ?? null, {
            status: r.status ?? 200,
            statusText: r.statusText ?? HTTP_STATUS_TEXT[r.status ?? 200],
            headers:
              r.headers ??
              new Headers({
                "content-type": "application/json",
              }),
          });

          ["ok", "redirected", "type", "url"].forEach((key) => {
            if (r.hasOwnProperty(key)) {
              Object.defineProperty(response, key, { value: r[key] });
            }
          });
          resolve(response);
        }, ms)
      )
  );
