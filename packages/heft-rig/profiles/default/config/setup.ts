import { chaiDomDiff, getDiffableHTML } from "@open-wc/semantic-dom-diff";
import { chai, expect } from "vitest";

const getViNamespace = (element) => {
  if (!element._vi_) {
    element._vi_ = {};
  }
  return element._vi_;
};

globalThis.getEventListeners = (element: HTMLElement) => {
  const viNamespace = getViNamespace(element);
  return viNamespace.allListeners || {};
};

globalThis.clearEventListeners = (element: HTMLElement) => {
  const viNamespace = getViNamespace(element);
  viNamespace.allListeners = {};
};

declare global {
  interface Window {
    getEventListeners: (
      element: HTMLElement
    ) => Record<string, EventListener[]>;
    clearEventListeners: (element: HTMLElement) => void;
  }
}

const nativeAdd = HTMLElement.prototype.addEventListener;
const nativeRemove = HTMLElement.prototype.removeEventListener;

HTMLElement.prototype.addEventListener = function (
  type: string,
  cb: EventListenerOrEventListenerObject,
  opts?: boolean | AddEventListenerOptions
) {
  const ns = ((this as any)._vi_ ??= {});
  const listeners = (ns.allListeners ??= {});
  if (!listeners[type]) listeners[type] = [];
  listeners[type].push(cb);
  nativeAdd.call(this, type, cb, opts);
};

HTMLElement.prototype.removeEventListener = function (
  type: string,
  cb: EventListenerOrEventListenerObject,
  opts?: boolean | EventListenerOptions
) {
  const listeners = (this as any)._vi_?.allListeners;
  if (listeners?.[type]) {
    const idx = listeners[type].indexOf(cb);
    if (idx !== -1) listeners[type].splice(idx, 1);
    if (listeners[type].length === 0) delete listeners[type];
  }
  nativeRemove.call(this, type, cb, opts);
};

chai.use(chaiDomDiff);

chai.use((_chai, utils) => {
  _chai.Assertion.addMethod(
    "equalTag",
    function equalTag(expected, options = {}) {
      const element = utils.flag(this, "object");
      const tagName = element?.localName || element?.tagName?.toLowerCase();

      try {
        new _chai.Assertion(element).dom.to.equal(expected, {
          ...options,
          ignoreChildren: [...(options.ignoreChildren || []), tagName],
        });
      } catch (e) {
        Error.captureStackTrace(e, equalTag);
        throw e;
      }
    }
  );

  _chai.Assertion.addMethod(
    "toMatchListeners",
    function toMatchListeners(expected: Record<string, number>) {
      const element = utils.flag(this, "object");
      const listeners = window.getEventListeners(element);
      const actual: Record<string, number> = {};
      for (const key in listeners) {
        actual[key] = listeners[key].length;
      }

      try {
        this.assert(
          JSON.stringify(actual) === JSON.stringify(expected),
          `expected listeners #{act} to match #{exp}`,
          `expected listeners #{act} to not match #{exp}`,
          expected,
          actual
        );
      } catch (e) {
        Error.captureStackTrace(e, toMatchListeners);
        throw e;
      }
    }
  );
});

expect.addSnapshotSerializer({
  test: (val) => val instanceof HTMLElement,
  print: (val: string | Node) => getDiffableHTML(val),
});

(globalThis as any).DOMTokenList = class {};

(globalThis as any).ServiceWorkerContainer = class {};

HTMLElement.prototype.checkVisibility = function () {
  return true;
};
