// @vitest-environment happy-dom

import { describe, it, expect } from "vitest";
import * as utils from "./index";

describe("nucleus-utils", () => {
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
    it("objToAttrs", () => {
      let result;
      result = utils.objToAttrs({ autoPlay: true });
      expect(result).to.deep.equal({ autoplay: "" });
      result = utils.objToAttrs({ autoPlay: false });
      expect(result).to.deep.equal({ autoplay: null });
      result = utils.objToAttrs({ autoPlay: 1 });
      expect(result).to.deep.equal({ autoplay: "1" });
      result = utils.objToAttrs({ autoPlay: 1.1 });
      expect(result).to.deep.equal({ autoplay: "1.1" });
      result = utils.objToAttrs({ autoPlay: "hello" });
      expect(result).to.deep.equal({ autoplay: "hello" });
      result = utils.objToAttrs({ autoPlay: ["hello", "world"] });
      expect(result).to.deep.equal({ autoplay: "2" });
    });
});
