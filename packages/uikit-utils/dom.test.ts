import { describe, it, expect } from "@excom-dev/heft-rig/node_modules/vitest";
import * as dom from "./dom";
import { createElement } from "./dom";

describe("Converter", () => {
  it("bindParamsToString: works without namespace", () => {
    const el = createElement("div", {
      attributes: {
        foo: "bar",
        baz: "qux",
      },
    });
    const result = dom.bindParamsToString(
      "/test/:foo/:baz?x=123",
      "",
      el.attributes,
    );
    expect(result).to.equal("/test/bar/qux?x=123");
  });

  it("bindParamsToString: works with missing attr", () => {
    const el = createElement("div", {
      attributes: {
        baz: "qux",
      },
    });
    const result = dom.bindParamsToString(
      "/test/:foo/:baz?x=123",
      "",
      el.attributes,
    );
    expect(result).to.equal("/test//qux?x=123");
  });

  it("bindParamsToString: works with namespace", () => {
    const el = createElement("div", {
      attributes: {
        "data-foo": "bar",
        "data-baz": "qux",
      },
    });
    const result = dom.bindParamsToString(
      "/test/:foo/:baz?x=123",
      "data",
      el.attributes,
    );
    expect(result).to.equal("/test/bar/qux?x=123");
  });

  it("bindParamsToString: works with custom attributes & camelCasing", () => {
    const el = createElement("an-element", {
      attributes: {
        "my-attr": "123",
        "my-other-attr": "456",
      },
    });
    const result = dom.bindParamsToString(
      "/test/:attr/:otherAttr?x=123",
      "my",
      el.attributes,
    );
    expect(result).to.equal("/test/123/456?x=123");
  });

  it("bindParamsToString: replaces multiple params matching the same attr", () => {
    const el = createElement("div", {
      attributes: {
        "x-foo-bar": "bar",
        "x-baz": "qux",
      },
    });
    const result = dom.bindParamsToString(
      "/test/:fooBar/:fooBar/:baz?x=123",
      "x",
      el.attributes,
    );
    expect(result).to.equal("/test/bar/bar/qux?x=123");
  });

  it("bindParamsToString: should avoid numbers as params", () => {
    const el = createElement("div", {
      attributes: {
        "param-:3000": "bar",
        "param-xyz": "qux",
      },
    });
    const result = dom.bindParamsToString(
      "localhost:3000/test:xyz",
      "param",
      el.attributes,
    );
    expect(result).to.equal("localhost:3000/testqux");
  });
  it("objToAttrs", () => {
    let result;
    result = dom.objToAttrs({ autoPlay: true });
    expect(result).to.deep.equal({ autoplay: "" });
    result = dom.objToAttrs({ autoPlay: false });
    expect(result).to.deep.equal({ autoplay: null });
    result = dom.objToAttrs({ autoPlay: 1 });
    expect(result).to.deep.equal({ autoplay: "1" });
    result = dom.objToAttrs({ autoPlay: 1.1 });
    expect(result).to.deep.equal({ autoplay: "1.1" });
    result = dom.objToAttrs({ autoPlay: "hello" });
    expect(result).to.deep.equal({ autoplay: "hello" });
    result = dom.objToAttrs({ autoPlay: ["hello", "world"] });
    expect(result).to.deep.equal({ autoplay: "2" });
  });
  it("converts attributes correctly", () => {
    expect(dom.Converter.type("boolean").attr.convert("")).to.be.true;
    expect(dom.Converter.type("boolean").attr.convert(null)).to.be.false;
    expect(dom.Converter.type("number").attr.convert("1")).to.equal(1);
    expect(dom.Converter.type("number").attr.convert("1.1")).to.equal(1.1);
    expect(dom.Converter.type("number").attr.convert("")).to.equal(null);
    expect(dom.Converter.type("string").attr.convert("")).to.equal("");
    expect(dom.Converter.type("string").attr.convert(null)).to.equal(null);
    expect(dom.Converter.type("string").attr.convert("hello")).to.equal(
      "hello",
    );
    expect(dom.Converter.type("tokens").attr.convert("hello")).to.deep.equal([
      "hello",
    ]);
    expect(
      dom.Converter.type("tokens").attr.convert("hello world"),
    ).to.deep.equal(["hello", "world"]);
    expect(dom.Converter.type("tokens").attr.convert(null)).to.equal(null);
    expect(dom.Converter.type("tokens").attr.convert("")).to.deep.equal([]);
  });

  it("converts properties correctly", () => {
    expect(dom.Converter.type("boolean").prop.convert(true)).to.equal("");
    expect(dom.Converter.type("boolean").prop.convert(false)).to.be.null;
    expect(dom.Converter.type("tokens").prop.convert(["hello"])).to.equal(
      "hello",
    );
    expect(
      dom.Converter.type("tokens").prop.convert(["hello", "world"]),
    ).to.equal("hello world");
    expect(dom.Converter.type("number").prop.convert(1)).to.equal("1");
    expect(dom.Converter.type("number").prop.convert(1.1)).to.equal("1.1");
    expect(dom.Converter.type("string").prop.convert("hello")).to.equal(
      "hello",
    );
    expect(dom.Converter.type("string").prop.convert(null)).to.equal(null);
    expect(dom.Converter.type("string").prop.convert("")).to.equal("");
    expect(dom.Converter.type("tokens").prop.convert(null)).to.equal(null);
    expect(dom.Converter.type("tokens").prop.convert([])).to.equal("");
  });

  it("sets attributes correctly", () => {
    const el = document.createElement("div");
    dom.setAttr(
      el,
      "auto-play",
      dom.Converter.type("boolean").prop.convert(true),
    );
    expect(el.getAttribute("auto-play")).to.equal("");
    dom.setAttr(
      el,
      "auto-play",
      dom.Converter.type("boolean").prop.convert(false),
    );
    expect(el.getAttribute("auto-play")).to.be.null;
    dom.setAttr(el, "auto-play", dom.Converter.type("number").prop.convert(1));
    expect(el.getAttribute("auto-play")).to.equal("1");
    dom.setAttr(
      el,
      "auto-play",
      dom.Converter.type("number").prop.convert(1.1),
    );
    expect(el.getAttribute("auto-play")).to.equal("1.1");
    dom.setAttr(
      el,
      "auto-play",
      dom.Converter.type("string").prop.convert("hello"),
    );
    expect(el.getAttribute("auto-play")).to.equal("hello");
    dom.setAttr(
      el,
      "auto-play",
      dom.Converter.type("tokens").prop.convert(["hello"]),
    );
    expect(el.getAttribute("auto-play")).to.equal("hello");
    dom.setAttr(
      el,
      "auto-play",
      dom.Converter.type("tokens").prop.convert(["hello", "world"]),
    );
    expect(el.getAttribute("auto-play")).to.equal("hello world");
  });

  it("gets attributes correctly", () => {
    const el = document.createElement("div");
    el.setAttribute("auto-play", "true");
    expect(
      dom.Converter.type("boolean").attr.convert(dom.getAttr(el, "auto-play")),
    ).to.be.true;
    el.setAttribute("auto-play", "1");
    expect(
      dom.Converter.type("number").attr.convert(dom.getAttr(el, "auto-play")),
    ).to.equal(1);
    el.setAttribute("auto-play", "hello");
    expect(
      dom.Converter.type("string").attr.convert(dom.getAttr(el, "auto-play")),
    ).to.equal("hello");
    el.setAttribute("auto-play", "hello world");
    expect(
      dom.Converter.type("tokens").attr.convert(dom.getAttr(el, "auto-play")),
    ).to.deep.equal(["hello", "world"]);
  });

  it("gets attribute names correctly", () => {
    expect(dom.Converter.getAttrName("myProp")).to.equal("my-prop");
    expect(dom.Converter.getAttrName("myPropAbc")).to.equal("my-prop-abc");
    expect(dom.Converter.getAttrName("myBOOL")).to.equal("my-b-o-o-l");
    expect(dom.Converter.getAttrName("myTokens")).to.equal("my-tokens");
    expect(dom.Converter.getAttrName("mytokens")).to.equal("mytokens");
  });

  it("gets property names correctly", () => {
    expect(dom.Converter.getPropName("my-bool")).to.equal("myBool");
    expect(dom.Converter.getPropName("my-b-o-o-l")).to.equal("myBOOL");
    expect(dom.Converter.getPropName("my-prop-abc")).to.equal("myPropAbc");
    expect(dom.Converter.getPropName("my-tokens")).to.equal("myTokens");
  });
});

describe("selectOne/selectAll", () => {
  it("uses root if provided", () => {
    document.body.innerHTML = `
      <section>
        <div><span>hello</span><span>world</span></div>
      </section>
    `;
    expect(dom.selectOne("span", { root: "section" })?.textContent).to.equal(
      "hello",
    );
    expect(dom.selectAll("span", { root: "section" })?.length).to.be.equal(2);
  });

  it("uses scope if provided", () => {
    document.body.innerHTML = `
      <main>
        <section id="section-0">
          <div>
            <a id="a-0">foo</a>
          </div>
          <div>
            <a id="a-1">bar</a>
          </div>
        </section>
        <section id="section-1">
          <div>
            <a id="a-2">baz</a>
          </div>
          <div>
            <a id="a-3">qux</a>
          </div>
        </section>
      </main>
    `;
    const a2 = document.querySelector("#a-2")!;
    expect(
      dom.selectOne("section:has(:scope)", { root: "main", scope: a2 })?.id,
    ).to.equal("section-1");
    // no root, should default to document
    expect(dom.selectOne("section:has(:scope)", { scope: a2 })?.id).to.equal(
      "section-1",
    );
    // should clean up temp attr
    expect(
      !![...a2.attributes].find((a) => a.name.startsWith("n-util-select-id")),
    ).to.be.false;

    // selectAll
    expect(
      dom.selectAll("section:has(:scope)", { root: "main", scope: a2 })?.length,
    ).to.be.equal(1);
    // no root, should default to document
    expect(
      dom.selectAll("section:has(:scope)", { scope: a2 })?.length,
    ).to.be.equal(1);
    // should clean up temp attr
    expect(
      !![...a2.attributes].find((a) => a.name.startsWith("n-util-select-id")),
    ).to.be.false;

    // should handle complex selectors
    expect(
      dom
        .selectAll("section:has(:scope), section:has(+section :scope) a#a-0", {
          scope: a2,
        })
        ?.map((e) => e.id),
    ).to.deep.equal(["a-0", "section-1"]);

    // when root and scope are the same, should not replace :scope
    const section = document.querySelector("#section-1")!;
    expect(
      dom.selectOne(":scope #a-2", { root: "#section-1", scope: section })?.id,
    ).to.equal("a-2");
  });
});
