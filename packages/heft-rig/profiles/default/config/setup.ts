import { chaiDomDiff, getDiffableHTML } from "@open-wc/semantic-dom-diff";
import { chai, expect } from "vitest";

const getViNamespace = (eventTargetAndOrElement) => {
  if (!eventTargetAndOrElement._vi_) {
    eventTargetAndOrElement._vi_ = {};
  }
  return eventTargetAndOrElement._vi_;
};

globalThis.getEventListeners = (target: EventTarget) => {
  const viNamespace = getViNamespace(target);
  return viNamespace.allListeners || {};
};

globalThis.clearEventListeners = (target: EventTarget) => {
  const viNamespace = getViNamespace(target);
  viNamespace.allListeners = {};
};

declare global {
  interface Window {
    getEventListeners: (target: EventTarget) => Record<string, EventListener[]>;
    clearEventListeners: (target: EventTarget) => void;
  }
}

const newAdd = (collection) =>
  function (
    type: string,
    cb: EventListenerOrEventListenerObject,
    opts?: boolean | AddEventListenerOptions,
  ) {
    const ns = ((this as any)._vi_ ??= {});
    const listeners = (ns.allListeners ??= {});
    if (!listeners[type]) listeners[type] = [];
    listeners[type].push(cb);
    collection.call(this, type, cb, opts);
  };

const newRemove = (collection) =>
  function (
    type: string,
    cb: EventListenerOrEventListenerObject,
    opts?: boolean | EventListenerOptions,
  ) {
    const listeners = (this as any)._vi_?.allListeners;
    if (listeners?.[type]) {
      const idx = listeners[type].indexOf(cb);
      if (idx !== -1) listeners[type].splice(idx, 1);
      if (listeners[type].length === 0) delete listeners[type];
    }
    collection.call(this, type, cb, opts);
  };

// Patch each prototype that owns add/remove in happy-dom. Replacing only
// EventTarget.prototype is not enough for HTMLElement.
for (const proto of [EventTarget.prototype, HTMLElement.prototype]) {
  proto.addEventListener = newAdd(proto.addEventListener);
  proto.removeEventListener = newRemove(proto.removeEventListener);
}
// happy-dom binds window/document listeners to the instance, so prototype
// patches never run for host-ref="window"|"document" cases.
for (const target of [window, document]) {
  target.addEventListener = newAdd(target.addEventListener);
  target.removeEventListener = newRemove(target.removeEventListener);
}

/**
 * happy-dom scopes Element#querySelector(All) matching to the element's
 * subtree, so ancestors outside `this` cannot participate. Browsers match
 * against the document, then keep descendants of `this` (see MDN).
 *
 * `:scope` is rewritten to a temporary attribute on `this`, same approach as
 * `@excom-dev/uikit-utils` `_select`.
 *
 * Document-wide lookup only sees connected nodes. Offline-parsed trees
 * (e.g. `div.innerHTML = ...` before `appendChild`) must fall back to
 * happy-dom's native subtree query — otherwise `is-active` / template
 * resolution during fixture setup fails with "Failed to find template".
 */
const documentQuerySelectorAll = Document.prototype.querySelectorAll;
const happyDomQuerySelector = Element.prototype.querySelector;
const happyDomQuerySelectorAll = Element.prototype.querySelectorAll;

const withScopeMarker = <T>(
  el: Element,
  selector: string,
  run: (sel: string) => T,
): T => {
  if (!selector.includes(":scope")) return run(selector);
  const tempAttr = `n-happy-dom-scope-${Math.random().toString(36).slice(2, 11)}`;
  el.setAttribute(tempAttr, "");
  try {
    return run(selector.replace(/:scope/g, `[${tempAttr}]`));
  } finally {
    el.removeAttribute(tempAttr);
  }
};

/**
 * Whether `node` is `root` or a descendant.
 *
 * Prefer `Node.contains`, but fall back to a childNodes walk: happy-dom can
 * report `form.contains(input) === false` (and a mismatched `parentElement`)
 * for controls inside a `<form>` that was parsed offline then appended.
 * `form.childNodes` still lists those controls correctly.
 */
const isWithin = (root: Node, node: Node): boolean => {
  if (root === node) return true;
  if (root.contains(node)) return true;
  const stack: ChildNode[] = Array.from(root.childNodes);
  while (stack.length) {
    const cur = stack.pop()!;
    if (cur === node) return true;
    if (cur.childNodes.length) stack.push(...cur.childNodes);
  }
  return false;
};

Element.prototype.querySelector = function querySelector(selectors: string) {
  return withScopeMarker(this, String(selectors), (scoped) => {
    if (!this.isConnected) {
      return happyDomQuerySelector.call(this, scoped);
    }
    const matches = documentQuerySelectorAll.call(this.ownerDocument, scoped);
    for (let i = 0; i < matches.length; i++) {
      const node = matches[i];
      if (isWithin(this, node)) return node;
    }
    return null;
  });
};

Element.prototype.querySelectorAll = function querySelectorAll(
  selectors: string,
) {
  return withScopeMarker(this, String(selectors), (scoped) => {
    if (!this.isConnected) {
      return happyDomQuerySelectorAll.call(this, scoped);
    }
    const matches = documentQuerySelectorAll.call(this.ownerDocument, scoped);
    const out: Element[] = [];
    for (let i = 0; i < matches.length; i++) {
      const node = matches[i];
      if (isWithin(this, node)) out.push(node);
    }
    return out;
  }) as unknown as NodeListOf<Element>;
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
        actual[key] = listeners[key]?.length;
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

  _chai.Assertion.addMethod(
    "toContainListeners",
    function toContainListeners(expected: Record<string, number>) {
      const element = utils.flag(this, "object");
      const listeners = window.getEventListeners(element);
      const actual: Record<string, number> = {};
      for (const key in listeners) {
        actual[key] = listeners[key]?.length ?? 0;
      }
      try {
        for (const key in expected) {
          this.assert(
            (actual[key] ?? 0) === expected[key],
            `expected listeners #{act} to match #{exp}`,
            `expected listeners #{act} to not match #{exp}`,
            expected,
            actual
          );
        }
      } catch (e) {
        Error.captureStackTrace(e, toContainListeners);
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
