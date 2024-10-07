// @vitest-environment happy-dom

import { describe, it, expect } from "vitest";
import * as utils from "./nucleus-utils";

describe("nucleus-utils", () => {
  it("isPojo", () => {
    expect(utils.isPojo({})).to.be.true;
    expect(utils.isPojo([])).to.be.false;
    expect(utils.isPojo(null)).to.be.false;
    expect(utils.isPojo(undefined)).to.be.false;
    expect(utils.isPojo(1)).to.be.false;
    expect(utils.isPojo("")).to.be.false;
    expect(utils.isPojo(true)).to.be.false;
    expect(utils.isPojo(() => {})).to.be.false;
  });

  it("tc", () => {
    expect(utils.tc(() => 1)).to.equal(1);
    expect(
      utils.tc(() => {
        throw new Error();
      })
    ).to.be.undefined;
  });

  it("capitalize", () => {
    expect(utils.capitalize("hello")).to.equal("Hello");
    expect(utils.capitalize("")).to.equal("");
  });

  it("attrToProp", () => {
    expect(utils.attrToProp("", "boolean")).to.be.true;
    expect(utils.attrToProp(null, "boolean")).to.be.false;
    expect(utils.attrToProp("1", "number")).to.equal(1);
    expect(utils.attrToProp("1.1", "number")).to.equal(1.1);
    expect(utils.attrToProp("hello", "string")).to.equal("hello");
    expect(utils.attrToProp("hello", "tokens")).to.deep.equal(["hello"]);
    expect(utils.attrToProp("hello world", "tokens")).to.deep.equal([
      "hello",
      "world",
    ]);
  });

  it("propToAttr", () => {
    expect(utils.propToAttr(true, "boolean")).to.equal("");
    expect(utils.propToAttr(false, "boolean")).to.be.null;
    expect(utils.propToAttr(["hello"], "tokens")).to.equal("hello");
    expect(utils.propToAttr(["hello", "world"], "tokens")).to.equal(
      "hello world"
    );
    expect(utils.propToAttr(1, "number")).to.equal("1");
    expect(utils.propToAttr(1.1, "number")).to.equal("1.1");
    expect(utils.propToAttr("hello", "string")).to.equal("hello");
  });

  it("setAttrFromProp", () => {
    const el = document.createElement("div");
    utils.setAttrFromProp(el, "auto-play", true, "boolean");
    expect(el.getAttribute("auto-play")).to.equal("");
    utils.setAttrFromProp(el, "auto-play", false, "boolean");
    expect(el.getAttribute("auto-play")).to.be.null;
    utils.setAttrFromProp(el, "auto-play", 1, "number");
    expect(el.getAttribute("auto-play")).to.equal("1");
    utils.setAttrFromProp(el, "auto-play", 1.1, "number");
    expect(el.getAttribute("auto-play")).to.equal("1.1");
    utils.setAttrFromProp(el, "auto-play", "hello", "string");
    expect(el.getAttribute("auto-play")).to.equal("hello");
    utils.setAttrFromProp(el, "auto-play", ["hello"], "tokens");
    expect(el.getAttribute("auto-play")).to.equal("hello");
    utils.setAttrFromProp(el, "auto-play", ["hello", "world"], "tokens");
  });

  it("objToAttrs", () => {
    let result
    result = utils.objToAttrs({ autoPlay: true });
    expect(result).to.deep.equal({ autoplay: '' });
    result = utils.objToAttrs({ autoPlay: false });
    expect(result).to.deep.equal({ autoplay: null });
    result = utils.objToAttrs({ autoPlay: 1 });
    expect(result).to.deep.equal({ autoplay: '1' });
    result = utils.objToAttrs({ autoPlay: 1.1 });
    expect(result).to.deep.equal({ autoplay: '1.1' });
    result = utils.objToAttrs({ autoPlay: 'hello' });
    expect(result).to.deep.equal({ autoplay: 'hello' });
    result = utils.objToAttrs({ autoPlay: ['hello', 'world'] });
    expect(result).to.deep.equal({ autoplay: '2' });
  });

  it("isBuiltInElement", () => {
    const el = document.createElement("div");
    expect(utils.isBuiltInElement(el)).to.be.true;
    const el2 = document.createElement("c-e");
    expect(utils.isBuiltInElement(el2)).to.be.false;
  })
});
