// @vitest-environment happy-dom

import { describe, it, expect } from "vitest";
import * as dom from "./dom";

describe("utils", () => {
  it("Converter.deserialize", () => {
    expect(dom.Converter.type("boolean").deserialize("")).to.be.true;
    expect(dom.Converter.type("boolean").deserialize(null)).to.be.false;
    expect(dom.Converter.type("number").deserialize("1")).to.equal(1);
    expect(dom.Converter.type("number").deserialize("1.1")).to.equal(1.1);
    expect(dom.Converter.type("number").deserialize("")).to.equal(null);
    expect(dom.Converter.type("string").deserialize("")).to.equal(null);
    expect(dom.Converter.type("string").deserialize("hello")).to.equal("hello");
    expect(dom.Converter.type("tokens").deserialize("hello")).to.deep.equal([
      "hello",
    ]);
    expect(
      dom.Converter.type("tokens").deserialize("hello world")
    ).to.deep.equal(["hello", "world"]);
  });

  it("Converter.serialize", () => {
    expect(dom.Converter.type("boolean").serialize(true)).to.equal("");
    expect(dom.Converter.type("boolean").serialize(false)).to.be.null;
    expect(dom.Converter.type("tokens").serialize(["hello"])).to.equal("hello");
    expect(dom.Converter.type("tokens").serialize(["hello", "world"])).to.equal(
      "hello world"
    );
    expect(dom.Converter.type("number").serialize(1)).to.equal("1");
    expect(dom.Converter.type("number").serialize(1.1)).to.equal("1.1");
    expect(dom.Converter.type("string").serialize("hello")).to.equal("hello");
  });

  it("Converter.setAttr", () => {
    const el = document.createElement("div");
    dom.Converter.type("boolean").setAttr(el, "auto-play", true);
    expect(el.getAttribute("auto-play")).to.equal("");
    dom.Converter.type("boolean").setAttr(el, "auto-play", false);
    expect(el.getAttribute("auto-play")).to.be.null;
    dom.Converter.type("number").setAttr(el, "auto-play", 1);
    expect(el.getAttribute("auto-play")).to.equal("1");
    dom.Converter.type("number").setAttr(el, "auto-play", 1.1);
    expect(el.getAttribute("auto-play")).to.equal("1.1");
    dom.Converter.type("string").setAttr(el, "auto-play", "hello");
    expect(el.getAttribute("auto-play")).to.equal("hello");
    dom.Converter.type("tokens").setAttr(el, "auto-play", ["hello"]);
    expect(el.getAttribute("auto-play")).to.equal("hello");
    dom.Converter.type("tokens").setAttr(el, "auto-play", ["hello", "world"]);
    expect(el.getAttribute("auto-play")).to.equal("hello world");
  });

  it("Converter.getAttr", () => {
    const el = document.createElement("div");
    el.setAttribute("auto-play", "true");
    expect(dom.Converter.type("boolean").getAttr(el, "auto-play")).to.be.true;
    el.setAttribute("auto-play", "1");
    expect(dom.Converter.type("number").getAttr(el, "auto-play")).to.equal(1);
    el.setAttribute("auto-play", "hello");
    expect(dom.Converter.type("string").getAttr(el, "auto-play")).to.equal(
      "hello"
    );
    el.setAttribute("auto-play", "hello world");
    expect(dom.Converter.type("tokens").getAttr(el, "auto-play")).to.deep.equal(
      ["hello", "world"]
    );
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
