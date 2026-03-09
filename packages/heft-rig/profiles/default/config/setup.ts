import { chaiDomDiff, getDiffableHTML } from "@open-wc/semantic-dom-diff";
import { chai, expect } from "vitest";

chai.use(chaiDomDiff);

chai.use((_chai, utils) => {
  _chai.Assertion.addMethod("equalTag", function equalTag(expected, options = {}) {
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
  });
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
