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
  });
});
