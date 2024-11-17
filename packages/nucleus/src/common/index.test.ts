// @vitest-environment happy-dom

import { describe, it, expect } from "vitest";
import * as utils from "./index";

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
});
