// @vitest-environment happy-dom

import { describe, it, expect } from "vitest";
import * as dom from "./dom";

describe("utils", () => {
  it("ATTR_CONVERTERS.deserialize", () => {
    expect(dom.ATTR_CONVERTERS.get("boolean").deserialize("")).to.be.true;
    expect(dom.ATTR_CONVERTERS.get("boolean").deserialize(null)).to.be.false;
    expect(dom.ATTR_CONVERTERS.get("number").deserialize("1")).to.equal(1);
    expect(dom.ATTR_CONVERTERS.get("number").deserialize("1.1")).to.equal(1.1);
    expect(dom.ATTR_CONVERTERS.get("number").deserialize("")).to.equal(null);
    expect(dom.ATTR_CONVERTERS.get("string").deserialize("")).to.equal(null);
    expect(dom.ATTR_CONVERTERS.get("string").deserialize("hello")).to.equal(
      "hello"
    );
    expect(
      dom.ATTR_CONVERTERS.get("tokens").deserialize("hello")
    ).to.deep.equal(["hello"]);
    expect(
      dom.ATTR_CONVERTERS.get("tokens").deserialize("hello world")
    ).to.deep.equal(["hello", "world"]);
  });

  it("ATTR_CONVERTERS.serialize", () => {
    expect(dom.ATTR_CONVERTERS.get("boolean").serialize(true)).to.equal("");
    expect(dom.ATTR_CONVERTERS.get("boolean").serialize(false)).to.be.null;
    expect(dom.ATTR_CONVERTERS.get("tokens").serialize(["hello"])).to.equal(
      "hello"
    );
    expect(
      dom.ATTR_CONVERTERS.get("tokens").serialize(["hello", "world"])
    ).to.equal("hello world");
    expect(dom.ATTR_CONVERTERS.get("number").serialize(1)).to.equal("1");
    expect(dom.ATTR_CONVERTERS.get("number").serialize(1.1)).to.equal("1.1");
    expect(dom.ATTR_CONVERTERS.get("string").serialize("hello")).to.equal(
      "hello"
    );
  });

  it("ATTR_CONVERTERS.setAttr", () => {
    const el = document.createElement("div");
    dom.ATTR_CONVERTERS.get("boolean").setAttr(el, "auto-play", true);
    expect(el.getAttribute("auto-play")).to.equal("");
    dom.ATTR_CONVERTERS.get("boolean").setAttr(el, "auto-play", false);
    expect(el.getAttribute("auto-play")).to.be.null;
    dom.ATTR_CONVERTERS.get("number").setAttr(el, "auto-play", 1);
    expect(el.getAttribute("auto-play")).to.equal("1");
    dom.ATTR_CONVERTERS.get("number").setAttr(el, "auto-play", 1.1);
    expect(el.getAttribute("auto-play")).to.equal("1.1");
    dom.ATTR_CONVERTERS.get("string").setAttr(el, "auto-play", "hello");
    expect(el.getAttribute("auto-play")).to.equal("hello");
    dom.ATTR_CONVERTERS.get("tokens").setAttr(el, "auto-play", ["hello"]);
    expect(el.getAttribute("auto-play")).to.equal("hello");
    dom.ATTR_CONVERTERS.get("tokens").setAttr(el, "auto-play", [
      "hello",
      "world",
    ]);
    expect(el.getAttribute("auto-play")).to.equal("hello world");
  });

  it("ATTR_CONVERTERS.getAttr", () => {
    const el = document.createElement("div");
    el.setAttribute("auto-play", "true");
    expect(dom.ATTR_CONVERTERS.get("boolean").getAttr(el, "auto-play")).to.be
      .true;
    el.setAttribute("auto-play", "1");
    expect(dom.ATTR_CONVERTERS.get("number").getAttr(el, "auto-play")).to.equal(
      1
    );
    el.setAttribute("auto-play", "hello");
    expect(dom.ATTR_CONVERTERS.get("string").getAttr(el, "auto-play")).to.equal(
      "hello"
    );
    el.setAttribute("auto-play", "hello world");
    expect(
      dom.ATTR_CONVERTERS.get("tokens").getAttr(el, "auto-play")
    ).to.deep.equal(["hello", "world"]);
  });

  it("ATTR_CONVERTERS.getAttrName", () => {
    expect(dom.ATTR_CONVERTERS.get("boolean").getAttrName("myProp")).to.equal(
      "my-prop"
    );
    expect(dom.ATTR_CONVERTERS.get("string").getAttrName("myPropAbc")).to.equal(
      "my-prop-abc"
    );
    expect(dom.ATTR_CONVERTERS.get("boolean").getAttrName("myBOOL")).to.equal(
      "my-b-o-o-l"
    );
    expect(dom.ATTR_CONVERTERS.get("tokens").getAttrName("myTokens")).to.equal(
      "my-tokens"
    );
    expect(dom.ATTR_CONVERTERS.get("tokens").getAttrName("mytokens")).to.equal(
      "mytokens"
    );
    expect(dom.ATTR_CONVERTERS.get("unknown").getAttrName("fooProp")).to.be
      .false;
    expect(dom.ATTR_CONVERTERS.get("unknown").getAttrName("barprop")).to.be
      .false;
  });

  it("ATTR_CONVERTERS.getPropName", () => {
    expect(dom.ATTR_CONVERTERS.get("boolean").getPropName("my-bool")).to.equal(
      "myBool"
    );
    expect(dom.ATTR_CONVERTERS.get("boolean").getPropName("my-b-o-o-l")).to.equal(
      "myBOOL"
    );
    expect(
      dom.ATTR_CONVERTERS.get("string").getPropName("my-prop-abc")
    ).to.equal("myPropAbc");
    expect(dom.ATTR_CONVERTERS.get("tokens").getPropName("my-tokens")).to.equal(
      "myTokens"
    );
    expect(dom.ATTR_CONVERTERS.get("unknown").getPropName("fooProp")).to.be
      .false;
    expect(dom.ATTR_CONVERTERS.get("unknown").getPropName("barprop")).to.be
      .false;
  });
});
