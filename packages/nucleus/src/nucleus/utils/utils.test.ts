// @vitest-environment happy-dom

import { describe, it, expect } from "vitest";
import * as utils from ".";
import { waitForValue } from "../../common/test-utils";

describe("utils", () => {
  it("isBuiltInElement", () => {
    const el = document.createElement("div");
    expect(utils.isBuiltInElement(el)).to.be.true;
    const el2 = document.createElement("c-e");
    expect(utils.isBuiltInElement(el2)).to.be.false;
  });
  it("getLifecycleHandlers", () => {
    const mockEl = { eventDefaultCallbacks: [() => {}] };
    const result = utils.getLifecycleHandlers(
      mockEl,
      "eventDefaultCallbacks"
    );
    expect(result).to.equal(mockEl.eventDefaultCallbacks);
  });

  it("cloneCbStruct", () => {
    const mockStruct = { a: [() => {}] };
    const result = utils.cloneCbStruct(mockStruct);
    expect(result).to.deep.equal(mockStruct);
  });

  it("effector", async () => {
    const div = document.createElement("div");
    // @ts-ignore - TODO - change effector type to take any element, because it does...
    const mutateDiv = utils
      .effector((_, param) => ({
        textContent: "Hello World",
        style: { color: "red" },
        returns: "YES",
        title: param,
      }))
      .bind(div);
    expect(mutateDiv("NEW_TITLE")).to.equal("YES");
    expect(div.textContent).to.equal("Hello World");
    expect(div.style.color).to.equal("red");
    expect(div.title).to.equal("NEW_TITLE");

    // @ts-ignore ^
    const mutateDivAsync = utils
      .effector(() => [
        waitForValue({ autofocus: true }),
        {
          textContent: "Hello!",
          style: { color: "blue" },
          returns: "PERHAPS",
        },
        waitForValue({
          id: "my-id",
        }),
        { id: "other-id" },
        waitForValue({
          title: "my-title",
        }),
      ])
      .bind(div);
    expect(await mutateDivAsync()).to.equal("PERHAPS");
    expect(div.autofocus).to.be.true;
    expect(div.textContent).to.equal("Hello!");
    expect(div.style.color).to.equal("blue");
    expect(div.id).to.equal("other-id");
    expect(div.title).to.equal("my-title");
    // @ts-ignore ^
    const mutateDivDoubleAsync = utils
      .effector(() =>
        waitForValue([
          {
            textContent: "World!",
            style: { color: "green" },
            returns: "NO",
          },
          waitForValue({ autofocus: false }),
          waitForValue({
            title: "z-title",
          }),
          { id: "y-id" },
          waitForValue({
            id: "x-id",
          }),
        ])
      )
      .bind(div);

    expect(await mutateDivDoubleAsync()).to.equal("NO");
    expect(div.autofocus).to.be.false;
    expect(div.textContent).to.equal("World!");
    expect(div.style.color).to.equal("green");
    expect(div.id).to.equal("x-id");
    expect(div.title).to.equal("z-title");
  });

  it("determineAttrNameFromProp", () => {
    expect(utils.determineAttrNameFromProp("myProp", "string", null)).to.equal(
      "my-prop"
    );
    expect(
      utils.determineAttrNameFromProp("myPropAbc", null, { type: "string" })
    ).to.equal("my-prop-abc");
    expect(
      utils.determineAttrNameFromProp("byBOOL", null, {
        type: "boolean",
        attr: "my-bool",
      })
    ).to.equal("my-bool");
    expect(
      utils.determineAttrNameFromProp("myProp", null, {
        type: "boolean",
        attr: false,
      })
    ).to.be.false;
    expect(() =>
      utils.determineAttrNameFromProp("onClick", null, { type: "string" })
    ).to.throw();
    expect(() =>
      utils.determineAttrNameFromProp("nAbc", null, { type: "string" })
    ).to.throw();
  });
});
