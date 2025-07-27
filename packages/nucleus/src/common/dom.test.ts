// @vitest-environment happy-dom

import { describe, it, expect } from "vitest";
import * as dom from "./dom";

describe("utils", () => {
  it("attrToProp", () => {
    expect(dom.attrToProp("", "boolean")).to.be.true;
    expect(dom.attrToProp(null, "boolean")).to.be.false;
    expect(dom.attrToProp("1", "number")).to.equal(1);
    expect(dom.attrToProp("1.1", "number")).to.equal(1.1);
    expect(dom.attrToProp("", "number")).to.equal(null);
    expect(dom.attrToProp("", "string")).to.equal(null);
    expect(dom.attrToProp("hello", "string")).to.equal("hello");
    expect(dom.attrToProp("hello", "tokens")).to.deep.equal(["hello"]);
    expect(dom.attrToProp("hello world", "tokens")).to.deep.equal([
      "hello",
      "world",
    ]);
  });

  it("propToAttr", () => {
    expect(dom.propToAttr(true, "boolean")).to.equal("");
    expect(dom.propToAttr(false, "boolean")).to.be.null;
    expect(dom.propToAttr(["hello"], "tokens")).to.equal("hello");
    expect(dom.propToAttr(["hello", "world"], "tokens")).to.equal(
      "hello world"
    );
    expect(dom.propToAttr(1, "number")).to.equal("1");
    expect(dom.propToAttr(1.1, "number")).to.equal("1.1");
    expect(dom.propToAttr("hello", "string")).to.equal("hello");
  });

  it("setAttrFromValue", () => {
    const el = document.createElement("div");
    dom.setAttrFromValue(el, "auto-play", true, "boolean");
    expect(el.getAttribute("auto-play")).to.equal("");
    dom.setAttrFromValue(el, "auto-play", false, "boolean");
    expect(el.getAttribute("auto-play")).to.be.null;
    dom.setAttrFromValue(el, "auto-play", 1, "number");
    expect(el.getAttribute("auto-play")).to.equal("1");
    dom.setAttrFromValue(el, "auto-play", 1.1, "number");
    expect(el.getAttribute("auto-play")).to.equal("1.1");
    dom.setAttrFromValue(el, "auto-play", "hello", "string");
    expect(el.getAttribute("auto-play")).to.equal("hello");
    dom.setAttrFromValue(el, "auto-play", ["hello"], "tokens");
    expect(el.getAttribute("auto-play")).to.equal("hello");
    dom.setAttrFromValue(el, "auto-play", ["hello", "world"], "tokens");
  });
});
