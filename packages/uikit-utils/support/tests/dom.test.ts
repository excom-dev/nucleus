import * as dom from "../../dom";
import { createElement } from "../../dom";
import { describe, expect, it } from "@excom-dev/heft-rig/node_modules/vitest";

describe("dom", () => {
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
  it("Converter: converts attributes correctly", () => {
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

  it("Converter: converts properties correctly", () => {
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

  it("Converter: sets attributes correctly", () => {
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

  it("Converter: gets attributes correctly", () => {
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

  it("Converter: gets attribute names correctly", () => {
    expect(dom.Converter.getAttrName("myProp")).to.equal("my-prop");
    expect(dom.Converter.getAttrName("myPropAbc")).to.equal("my-prop-abc");
    expect(dom.Converter.getAttrName("myBOOL")).to.equal("my-b-o-o-l");
    expect(dom.Converter.getAttrName("myTokens")).to.equal("my-tokens");
    expect(dom.Converter.getAttrName("mytokens")).to.equal("mytokens");
  });

  it("Converter: gets property names correctly", () => {
    expect(dom.Converter.getPropName("my-bool")).to.equal("myBool");
    expect(dom.Converter.getPropName("my-b-o-o-l")).to.equal("myBOOL");
    expect(dom.Converter.getPropName("my-prop-abc")).to.equal("myPropAbc");
    expect(dom.Converter.getPropName("my-tokens")).to.equal("myTokens");
  });

  it("objToAttrs: converts object to object of attribute key-value pairs", () => {
    const expectationMatrix = {
      names: [
        {
          input: "autoPlay",
          opts: { preserveKey: true, convertNonPrimitives: true },
          output: "autoplay",
        },
        {
          input: "autoPlay",
          opts: { preserveKey: false, convertNonPrimitives: true },
          output: "auto-play",
        },
        {
          input: "autoPlay",
          opts: { prefix: "data-", convertNonPrimitives: true },
          output: "data-auto-play",
        },
        {
          input: "autoPlay",
          opts: {
            prefix: "data-",
            preserveKey: true,
            convertNonPrimitives: true,
          },
          output: "data-autoplay",
        },
        {
          input: "autoPlay",
          opts: {
            prefix: "data-",
            preserveKey: false,
            convertNonPrimitives: true,
          },
          output: "data-auto-play",
        },
        {
          input: "autoPlay",
          opts: {
            prefix: "object",
            preserveKey: false,
            convertNonPrimitives: true,
          },
          output: "objectauto-play",
        },
        {
          input: "play",
          opts: {
            prefix: "auto",
            preserveKey: false,
            convertNonPrimitives: true,
          },
          output: "autoplay",
        },
      ],
      values: [
        // nullish
        [null, null],
        [undefined, null],
        // boolean
        [true, ""],
        [false, null],
        // number
        [1, "1"],
        [1.1, "1.1"],
        [-7, "-7"],
        [Infinity, "Infinity"],
        [-Infinity, "-Infinity"],
        [NaN, "NaN"],
        [0, "0"],
        [-0, "0"],
        // string
        ["hello", "hello"],
        ["", ""],
        ["hello world", "hello world"],
        // tokens
        [["hello"], "hello"],
        [["hello", "world"], "hello world"],
        [[], ""],
        // non-primitive array
        [[new Object()], "1"],
        [[new Object(), new Object()], "2"],
        // object
        [{ foo: "abc" }, "1"],
        [{ foo: "abc", bar: "baz" }, "2"],
        [{}, "0"],
        // other non-primitives
        [1n, ""],
        [2n, ""],
        [BigInt(1), ""],
        [() => {}, ""],
        [Symbol("hello"), ""],
        [new Date(), ""],
        [new RegExp("hello"), ""],
        [new Map(), ""],
        [new Set(), ""],
        [new ArrayBuffer(1), ""],
        [new Uint8Array(1), ""],
        [new Uint16Array(1), ""],
        [new Uint32Array(1), ""],
      ],
    } as const;
    expectationMatrix.names.forEach(({ input, opts, output }) => {
      expectationMatrix.values.forEach(([inputVal, outputVal]) => {
        expect(
          dom.objToAttrs({ [input]: inputVal }, opts),
          `(${input}: ${inputVal?.constructor.name || "unknown"}<${String(inputVal)}>)`,
        ).to.deep.equal({
          [output]: outputVal,
        });
      });
    });
  });

  it("selectOne/selectAll: uses root if provided", () => {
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

  it("selectOne/selectAll: uses scope if provided", () => {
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
