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
});
