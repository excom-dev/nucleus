// @vitest-environment happy-dom

import { describe, it, expect } from "vitest";
import * as dom from "./dom";

describe("utils", () => {
  it("Converter.attr.convert", () => {
    expect(dom.Converter.type("boolean").attr.convert("")).to.be.true;
    expect(dom.Converter.type("boolean").attr.convert(null)).to.be.false;
    expect(dom.Converter.type("number").attr.convert("1")).to.equal(1);
    expect(dom.Converter.type("number").attr.convert("1.1")).to.equal(1.1);
    expect(dom.Converter.type("number").attr.convert("")).to.equal(null);
    expect(dom.Converter.type("string").attr.convert("")).to.equal("");
    expect(dom.Converter.type("string").attr.convert(null)).to.equal(null);
    expect(dom.Converter.type("string").attr.convert("hello")).to.equal(
      "hello"
    );
    expect(dom.Converter.type("tokens").attr.convert("hello")).to.deep.equal([
      "hello",
    ]);
    expect(
      dom.Converter.type("tokens").attr.convert("hello world")
    ).to.deep.equal(["hello", "world"]);
    expect(dom.Converter.type("tokens").attr.convert(null)).to.equal(null);
    expect(dom.Converter.type("tokens").attr.convert("")).to.deep.equal([]);
  });

  it("Converter.prop.convert", () => {
    expect(dom.Converter.type("boolean").prop.convert(true)).to.equal("");
    expect(dom.Converter.type("boolean").prop.convert(false)).to.be.null;
    expect(dom.Converter.type("tokens").prop.convert(["hello"])).to.equal(
      "hello"
    );
    expect(
      dom.Converter.type("tokens").prop.convert(["hello", "world"])
    ).to.equal("hello world");
    expect(dom.Converter.type("number").prop.convert(1)).to.equal("1");
    expect(dom.Converter.type("number").prop.convert(1.1)).to.equal("1.1");
    expect(dom.Converter.type("string").prop.convert("hello")).to.equal(
      "hello"
    );
    expect(dom.Converter.type("string").prop.convert(null)).to.equal(null);
    expect(dom.Converter.type("string").prop.convert("")).to.equal("");
    expect(dom.Converter.type("tokens").prop.convert(null)).to.equal(null);
    expect(dom.Converter.type("tokens").prop.convert([])).to.equal("");
  });

  it("setAttr", () => {
    const el = document.createElement("div");
    dom.setAttr(
      el,
      "auto-play",
      dom.Converter.type("boolean").prop.convert(true)
    );
    expect(el.getAttribute("auto-play")).to.equal("");
    dom.setAttr(
      el,
      "auto-play",
      dom.Converter.type("boolean").prop.convert(false)
    );
    expect(el.getAttribute("auto-play")).to.be.null;
    dom.setAttr(el, "auto-play", dom.Converter.type("number").prop.convert(1));
    expect(el.getAttribute("auto-play")).to.equal("1");
    dom.setAttr(
      el,
      "auto-play",
      dom.Converter.type("number").prop.convert(1.1)
    );
    expect(el.getAttribute("auto-play")).to.equal("1.1");
    dom.setAttr(
      el,
      "auto-play",
      dom.Converter.type("string").prop.convert("hello")
    );
    expect(el.getAttribute("auto-play")).to.equal("hello");
    dom.setAttr(
      el,
      "auto-play",
      dom.Converter.type("tokens").prop.convert(["hello"])
    );
    expect(el.getAttribute("auto-play")).to.equal("hello");
    dom.setAttr(
      el,
      "auto-play",
      dom.Converter.type("tokens").prop.convert(["hello", "world"])
    );
    expect(el.getAttribute("auto-play")).to.equal("hello world");
  });

  it("getAttr", () => {
    const el = document.createElement("div");
    el.setAttribute("auto-play", "true");
    expect(
      dom.Converter.type("boolean").attr.convert(dom.getAttr(el, "auto-play"))
    ).to.be.true;
    el.setAttribute("auto-play", "1");
    expect(
      dom.Converter.type("number").attr.convert(dom.getAttr(el, "auto-play"))
    ).to.equal(1);
    el.setAttribute("auto-play", "hello");
    expect(
      dom.Converter.type("string").attr.convert(dom.getAttr(el, "auto-play"))
    ).to.equal("hello");
    el.setAttribute("auto-play", "hello world");
    expect(
      dom.Converter.type("tokens").attr.convert(dom.getAttr(el, "auto-play"))
    ).to.deep.equal(["hello", "world"]);
  });

  it("Converter.getAttrName", () => {
    expect(dom.Converter.getAttrName("myProp")).to.equal("my-prop");
    expect(dom.Converter.getAttrName("myPropAbc")).to.equal("my-prop-abc");
    expect(dom.Converter.getAttrName("myBOOL")).to.equal("my-b-o-o-l");
    expect(dom.Converter.getAttrName("myTokens")).to.equal("my-tokens");
    expect(dom.Converter.getAttrName("mytokens")).to.equal("mytokens");
  });

  it("Converter.getPropName", () => {
    expect(dom.Converter.getPropName("my-bool")).to.equal("myBool");
    expect(dom.Converter.getPropName("my-b-o-o-l")).to.equal("myBOOL");
    expect(dom.Converter.getPropName("my-prop-abc")).to.equal("myPropAbc");
    expect(dom.Converter.getPropName("my-tokens")).to.equal("myTokens");
  });
});
