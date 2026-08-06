import * as utils from "../../common";
import { describe, expect, it } from "@excom-dev/heft-rig/node_modules/vitest";

describe("common", () => {
  it("toArray", () => {
    expect(utils.toArray(1)).to.deep.equal([1]);
    expect(utils.toArray([1, 2, 3])).to.deep.equal([1, 2, 3]);
  });
  it("isPojo", () => {
    expect(utils.isPojo({})).to.be.true;
    expect(utils.isPojo([])).to.be.false;
    expect(utils.isPojo(null)).to.be.false;
    expect(utils.isPojo(undefined)).to.be.false;
    expect(utils.isPojo(1)).to.be.false;
  });
  it("pathJoin", () => {
    expect(utils.pathJoin(["a", "b", "c"])).to.equal("a/b/c");
    expect(utils.pathJoin(["a", "b", "c"], "-")).to.equal("a-b-c");
  });
  it("isNumber", () => {
    expect(utils.isNumber(1)).to.be.true;
    expect(utils.isNumber(1.1)).to.be.true;
    expect(utils.isNumber("1")).to.be.false;
    expect(utils.isNumber(null)).to.be.false;
    expect(utils.isNumber(undefined)).to.be.false;
  });
  it("deepClone", () => {
    expect(utils.deepClone({ a: 1 })).to.deep.equal({ a: 1 });
    expect(utils.deepClone([1, 2, 3])).to.deep.equal([1, 2, 3]);
  });
  it("tc", () => {
    expect(utils.tc(() => 1)).to.equal(1);
    expect(
      utils.tc(() => {
        throw new Error();
      })
    ).to.be.undefined;
  });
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
  it("deepMerge", () => {
    expect(utils.deepMerge({ a: 1 }, { b: 2 })).to.deep.equal({ a: 1, b: 2 });
    expect(utils.deepMerge({ a: 1 }, { a: 2 })).to.deep.equal({ a: 2 });
    expect(utils.deepMerge({ a: 1 }, { a: { b: 2 } })).to.deep.equal({
      a: { b: 2 },
    });
    expect(
      utils.deepMerge({ a: 1 }, { b: 2 }, { c: 3 }),
    ).to.deep.equal({ a: 1, b: 2, c: 3 });
    expect(
      utils.deepMerge({ a: 1 }, { a: 2 }, { a: 3 }),
    ).to.deep.equal({ a: 3 });
    expect(
      utils.deepMerge(
        { a: { x: 1 } },
        { a: { y: 2 } },
        { a: { z: 3 } },
      ),
    ).to.deep.equal({ a: { x: 1, y: 2, z: 3 } });
    expect(
      utils.deepMerge(
        { a: { x: 1 }, b: "keep" },
        { a: { y: 2 }, c: true },
        { a: { x: 10 } },
      ),
    ).to.deep.equal({ a: { x: 10, y: 2 }, b: "keep", c: true });
    expect(
      utils.deepMerge({ a: 1 }, null, { b: 2 }),
    ).to.deep.equal({ a: 1, b: 2 });
    expect(
      utils.deepMerge(undefined, { a: 1 }, false, { b: 2 }, 0, "", { c: 3 }),
    ).to.deep.equal({ a: 1, b: 2, c: 3 });
  });
  it("deleteUndefined", () => {
    expect(utils.deleteUndefined({ a: 1, b: undefined, c: "ok" })).to.deep.equal({
      a: 1,
      c: "ok",
    });
    expect(utils.deleteUndefined({ x: undefined, y: undefined })).to.deep.equal({});
    expect(utils.deleteUndefined({ a: 0, b: null, c: false, d: "" })).to.deep.equal({
      a: 0,
      b: null,
      c: false,
      d: "",
    });
    expect(
      utils.deleteUndefined({ a: 1, b: { x: undefined, y: 2 } }),
    ).to.deep.equal({ a: 1, b: { x: undefined, y: 2 } });
    expect(
      utils.deleteUndefined({ a: 1, b: { x: undefined, y: 2 } }, { nested: true }),
    ).to.deep.equal({ a: 1, b: { y: 2 } });
    expect(
      utils.deleteUndefined(
        { a: { b: { c: undefined, d: 3 }, e: undefined } },
        { nested: true },
      ),
    ).to.deep.equal({ a: { b: { d: 3 } } });
  });

  it("toJsonSafe: defaults for primitives, functions, and POJOs", () => {
    expect(utils.toJsonSafe(null)).to.equal(null);
    expect(utils.toJsonSafe(1)).to.equal(1);
    expect(utils.toJsonSafe("hi")).to.equal("hi");
    expect(utils.toJsonSafe(true)).to.equal(true);
    expect(utils.toJsonSafe(1n)).to.equal("1");
    expect(utils.toJsonSafe(Symbol("s"))).to.equal("Symbol(s)");
    expect(utils.toJsonSafe(() => {})).to.equal("<Function>");
    expect(utils.toJsonSafe({ a: 1, b: { c: 2 } })).to.deep.equal({
      a: 1,
      b: { c: 2 },
    });
    expect(utils.toJsonSafe([1, { a: 2 }])).to.deep.equal([1, { a: 2 }]);
  });

  it("toJsonSafe: defaults for DOM, WeakRef, and non-POJOs", () => {
    const el = document.createElement("div");
    el.id = "x";
    expect(utils.toJsonSafe(el)).to.equal("<DIV>");
    expect(utils.toJsonSafe(document.createTextNode("t"))).to.equal("<3>");
    expect(utils.toJsonSafe(new WeakRef(el))).to.equal("<WeakRef>");
    expect(utils.toJsonSafe(Promise.resolve(1))).to.match(/^</);
    expect(utils.toJsonSafe(new Map())).to.match(/^</);
  });

  it("toJsonSafe: circular refs and null-prototype objects", () => {
    const circular: Record<string, unknown> = { a: 1 };
    circular.self = circular;
    expect(utils.toJsonSafe(circular)).to.deep.equal({
      a: 1,
      self: { $constructor: "Circular" },
    });
    expect(utils.toJsonSafe(Object.assign(Object.create(null), { a: 1 }))).to.deep.equal({
      a: 1,
    });
  });

  it("deepCompare: primitives and identity", () => {
    expect(utils.deepCompare(1, 1)).to.be.true;
    expect(utils.deepCompare("a", "a")).to.be.true;
    expect(utils.deepCompare(true, true)).to.be.true;
    expect(utils.deepCompare(null, null)).to.be.true;
    expect(utils.deepCompare(undefined, undefined)).to.be.true;
    expect(utils.deepCompare(NaN, NaN)).to.be.true;
    expect(utils.deepCompare(1, 2)).to.be.false;
    expect(utils.deepCompare("a", "b")).to.be.false;
    expect(utils.deepCompare(null, undefined)).to.be.false;
    expect(utils.deepCompare(1, "1")).to.be.false;
    expect(utils.deepCompare(0, false)).to.be.false;
    const ref = {};
    expect(utils.deepCompare(ref, ref)).to.be.true;
  });

  it("deepCompare: nested POJOs and arrays", () => {
    expect(utils.deepCompare({ a: 1 }, { a: 1 })).to.be.true;
    expect(utils.deepCompare({ a: 1 }, { a: 2 })).to.be.false;
    expect(utils.deepCompare({ a: 1 }, { a: 1, b: 2 })).to.be.false;
    expect(utils.deepCompare({ a: 1, b: 2 }, { b: 2, a: 1 })).to.be.true;
    expect(
      utils.deepCompare(
        { a: { b: [1, { c: 2 }] } },
        { a: { b: [1, { c: 2 }] } },
      ),
    ).to.be.true;
    expect(
      utils.deepCompare(
        { a: { b: [1, { c: 2 }] } },
        { a: { b: [1, { c: 3 }] } },
      ),
    ).to.be.false;
    expect(utils.deepCompare([1, 2, 3], [1, 2, 3])).to.be.true;
    expect(utils.deepCompare([1, 2, 3], [1, 2])).to.be.false;
    expect(utils.deepCompare([1, [2, 3]], [1, [2, 3]])).to.be.true;
    expect(utils.deepCompare([], [])).to.be.true;
    expect(utils.deepCompare({}, {})).to.be.true;
    expect(utils.deepCompare([], {})).to.be.false;
    expect(utils.deepCompare({ 0: 1 }, [1])).to.be.false;
    expect(
      utils.deepCompare(Object.assign(Object.create(null), { a: 1 }), { a: 1 }),
    ).to.be.true;
  });

  it("deepCompare: unknown constructors use ===", () => {
    class MyUser {
      constructor(public name: string) {}
    }
    const user = new MyUser("ada");
    expect(utils.deepCompare(user, user)).to.be.true;
    expect(utils.deepCompare(user, new MyUser("ada"))).to.be.false;
    expect(utils.deepCompare({ user }, { user })).to.be.true;
    expect(utils.deepCompare({ user }, { user: new MyUser("ada") })).to.be.false;
    expect(utils.deepCompare([user], [user])).to.be.true;
    expect(utils.deepCompare([user], [new MyUser("ada")])).to.be.false;
    expect(utils.deepCompare(new Date(0), new Date(0))).to.be.false;
    expect(utils.deepCompare(/a/, /a/)).to.be.false;
    const el = document.createElement("div");
    expect(utils.deepCompare(el, el)).to.be.true;
    expect(utils.deepCompare(el, document.createElement("div"))).to.be.false;
  });

  it("toJsonSafe: custom serializers override defaults (devtools shape)", () => {
    // Mirrors packages/nucleus/src/devtools-hook.ts serializers.
    const serializers = {
      function: () => ({ $constructor: "Function" }),
      WeakRef: (value: WeakRef<WeakKey>) => {
        const deref = value.deref();
        return deref === undefined ? null : deref;
      },
      Node: (value: Node) => ({
        $node: value.nodeName,
      }),
      Element: (value: Element) => ({
        $element: value.localName ?? value.nodeName,
        id: value.id || null,
      }),
      UnknownObject: (value: unknown) => ({
        $constructor:
          (value as object).constructor?.name ||
          Object.prototype.toString.call(value),
      }),
    };

    const el = document.createElement("span");
    el.id = "probe";
    const text = document.createTextNode("hi");

    expect(utils.toJsonSafe(() => {}, serializers)).to.deep.equal({
      $constructor: "Function",
    });
    expect(utils.toJsonSafe(el, serializers)).to.deep.equal({
      $element: "span",
      id: "probe",
    });
    expect(utils.toJsonSafe(text, serializers)).to.deep.equal({
      $node: "#text",
    });
    expect(utils.toJsonSafe(new WeakRef(el), serializers)).to.deep.equal({
      $element: "span",
      id: "probe",
    });
    expect(utils.toJsonSafe(new WeakRef({ a: 1 }), serializers)).to.deep.equal({
      a: 1,
    });
    expect(utils.toJsonSafe(Promise.resolve(), serializers)).to.deep.equal({
      $constructor: "Promise",
    });
    expect(
      utils.toJsonSafe({ fn: () => {}, nested: { el } }, serializers),
    ).to.deep.equal({
      fn: { $constructor: "Function" },
      nested: { el: { $element: "span", id: "probe" } },
    });
  });
});
