// @vitest-environment happy-dom

import { describe, it, expect } from "vitest";
import * as utils from ".";
import { waitForValue } from "../../common/test-utils";

describe("utils", () => {
  it("attrToProp", () => {
    expect(utils.attrToProp("", "boolean")).to.be.true;
    expect(utils.attrToProp(null, "boolean")).to.be.false;
    expect(utils.attrToProp("1", "number")).to.equal(1);
    expect(utils.attrToProp("1.1", "number")).to.equal(1.1);
    expect(utils.attrToProp("hello", "string")).to.equal("hello");
    expect(utils.attrToProp("hello", "tokens")).to.deep.equal(["hello"]);
    expect(utils.attrToProp("hello world", "tokens")).to.deep.equal([
      "hello",
      "world",
    ]);
  });

  it("propToAttr", () => {
    expect(utils.propToAttr(true, "boolean")).to.equal("");
    expect(utils.propToAttr(false, "boolean")).to.be.null;
    expect(utils.propToAttr(["hello"], "tokens")).to.equal("hello");
    expect(utils.propToAttr(["hello", "world"], "tokens")).to.equal(
      "hello world"
    );
    expect(utils.propToAttr(1, "number")).to.equal("1");
    expect(utils.propToAttr(1.1, "number")).to.equal("1.1");
    expect(utils.propToAttr("hello", "string")).to.equal("hello");
  });

  it("setAttrFromProp", () => {
    const el = document.createElement("div");
    utils.setAttrFromProp(el, "auto-play", true, "boolean");
    expect(el.getAttribute("auto-play")).to.equal("");
    utils.setAttrFromProp(el, "auto-play", false, "boolean");
    expect(el.getAttribute("auto-play")).to.be.null;
    utils.setAttrFromProp(el, "auto-play", 1, "number");
    expect(el.getAttribute("auto-play")).to.equal("1");
    utils.setAttrFromProp(el, "auto-play", 1.1, "number");
    expect(el.getAttribute("auto-play")).to.equal("1.1");
    utils.setAttrFromProp(el, "auto-play", "hello", "string");
    expect(el.getAttribute("auto-play")).to.equal("hello");
    utils.setAttrFromProp(el, "auto-play", ["hello"], "tokens");
    expect(el.getAttribute("auto-play")).to.equal("hello");
    utils.setAttrFromProp(el, "auto-play", ["hello", "world"], "tokens");
  });

  it("isBuiltInElement", () => {
    const el = document.createElement("div");
    expect(utils.isBuiltInElement(el)).to.be.true;
    const el2 = document.createElement("c-e");
    expect(utils.isBuiltInElement(el2)).to.be.false;
  });
  it("getLifecycleHandlers", () => {
    const mockEl = { onEventDefaultCallbacks: [() => {}] };
    const result = utils.getLifecycleHandlers(
      mockEl,
      "onEventDefaultCallbacks"
    );
    expect(result).to.equal(mockEl.onEventDefaultCallbacks);
  });

  // it("pushPropCallback", () => {
  //   const mockEl = { onEventDefaultCallbacks: [] };
  //   const mockFn = () => {};
  //   utils.pushPropCallback(mockEl, "onEventDefaultCallbacks", mockFn);
  //   expect(mockEl.onEventDefaultCallbacks).to.deep.equal([mockFn]);
  // });

  // it("splicePropCallback", () => {
  //   const mockFn = () => {};
  //   const mockArr = [mockFn];
  //   utils.splicePropCallback(mockArr, mockFn);
  //   expect(mockArr).to.deep.equal([]);
  // });

  // it("removePropCallback", () => {
  //   const mockFn = () => {};
  //   const mockEl = { onEventDefaultCallbacks: [mockFn] };
  //   utils.removePropCallback(mockEl, "onEventDefaultCallbacks", mockFn);
  //   expect(mockEl.onEventDefaultCallbacks).to.deep.equal([]);
  // });

  it("cloneCbStruct", () => {
    const mockStruct = { a: [() => {}] };
    const result = utils.cloneCbStruct(mockStruct);
    expect(result).to.deep.equal(mockStruct);
  });

  it("execFns", async () => {
    let returnedResults: number[] = [];
    const push = (value) => {
      returnedResults.push(value);
      return value;
    };
    const asyncFns = await utils.execFns(
      [
        () => push(1),
        () => push(2),
        waitForValue(3).then((v) => push(v)),
        () => push(4),
        waitForValue(5).then((v) => push(v)),
      ]
    );
    expect(asyncFns).to.deep.equal([1, 2, 3, 4, 5]);
    expect(returnedResults).to.deep.equal([1, 2, 3, 4, 5]);

    returnedResults = [];
    const syncFns = utils.execFns(
      [() => push(1), () => push(2), () => push(3)]
    );
    expect(syncFns).to.deep.equal([1, 2, 3]);
    expect(returnedResults).to.deep.equal([1, 2, 3]);

    returnedResults = [];
    const syncFnsRunAsync = utils.execFns([
      () => push(1),
      () => push(2),
      () => push(3),
    ]);
    expect(syncFnsRunAsync).to.deep.equal([1, 2, 3]);
    expect(returnedResults).to.deep.equal([1, 2, 3]);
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
