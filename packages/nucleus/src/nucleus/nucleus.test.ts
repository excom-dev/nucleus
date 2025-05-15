// @vitest-environment happy-dom
import { describe, it, expect, beforeAll, vi, afterEach } from "vitest";
import { Nucleus } from "./nucleus";

describe("test-element", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });
  beforeAll(() => {
    const TestElement = Nucleus({
      tag: "test-element",
      props: {
        myString: "string",
        myNumber: "number",
        myBoolean: "boolean",
        myTokens: "tokens",
        pTag: "element",
      },
    })
      .onPropChanged("myString", vi.fn())
      .onPropSet("myString", vi.fn())
      .onPropUnset("myString", vi.fn())
      .onPropChanged("myNumber", vi.fn())
      .onPropSet("myNumber", vi.fn())
      .onPropUnset("myNumber", vi.fn())
      .onPropChanged("myBoolean", vi.fn())
      .onPropSet("myBoolean", vi.fn())
      .onPropUnset("myBoolean", vi.fn())
      .onPropChanged("myTokens", vi.fn())
      .onPropSet("myTokens", vi.fn())
      .onPropUnset("myTokens", vi.fn())
      .onPropChanged("pTag", vi.fn())
      .onPropSet("pTag", vi.fn())
      .onPropUnset("pTag", vi.fn())
      .onConnected((element) => ({
        pTag: element.querySelector("p"),
      }));
    TestElement.define();
  });
  it("calls correct string prop callbacks", async () => {
    document.body.innerHTML = `<test-element><p></p></test-element>`;
    const testElement = document.querySelector("test-element");
    const { onPropChangedCallbacks, onPropSetCallbacks, onPropUnsetCallbacks } =
      testElement._n_.subClass;

    // test setting
    testElement.myString = "foo";
    expect(onPropChangedCallbacks.myString[0]).toHaveBeenCalledTimes(1);
    expect(onPropSetCallbacks.myString[0]).toHaveBeenCalledTimes(1);
    expect(onPropUnsetCallbacks.myString[0]).toHaveBeenCalledTimes(0);
    // with empty value
    testElement.myString = "";
    expect(onPropChangedCallbacks.myString[0]).toHaveBeenCalledTimes(2);
    expect(onPropSetCallbacks.myString[0]).toHaveBeenCalledTimes(1);
    expect(onPropUnsetCallbacks.myString[0]).toHaveBeenCalledTimes(1);
    // test unsetting
    testElement.myString = null;
    expect(onPropChangedCallbacks.myString[0]).toHaveBeenCalledTimes(3);
    expect(onPropSetCallbacks.myString[0]).toHaveBeenCalledTimes(1);
    expect(onPropUnsetCallbacks.myString[0]).toHaveBeenCalledTimes(2);
  });

  it("calls correct boolean prop callbacks", async () => {
    document.body.innerHTML = `<test-element><p></p></test-element>`;
    const testElement = document.querySelector("test-element");
    const { onPropChangedCallbacks, onPropSetCallbacks, onPropUnsetCallbacks } =
      testElement._n_.subClass;

    // test setting
    testElement.myBoolean = true;
    expect(onPropChangedCallbacks.myBoolean[0]).toHaveBeenCalledTimes(1);
    expect(onPropSetCallbacks.myBoolean[0]).toHaveBeenCalledTimes(1);
    expect(onPropUnsetCallbacks.myBoolean[0]).toHaveBeenCalledTimes(0);
    // with empty value
    testElement.myBoolean = false;
    expect(onPropChangedCallbacks.myBoolean[0]).toHaveBeenCalledTimes(2);
    expect(onPropSetCallbacks.myBoolean[0]).toHaveBeenCalledTimes(1);
    expect(onPropUnsetCallbacks.myBoolean[0]).toHaveBeenCalledTimes(1);
  });

  it("calls correct number prop callbacks", async () => {
    document.body.innerHTML = `<test-element><p></p></test-element>`;
    const testElement = document.querySelector("test-element");
    const { onPropChangedCallbacks, onPropSetCallbacks, onPropUnsetCallbacks } =
      testElement._n_.subClass;

    // test setting
    testElement.myNumber = 1;
    expect(onPropChangedCallbacks.myNumber[0]).toHaveBeenCalledTimes(1);
    expect(onPropSetCallbacks.myNumber[0]).toHaveBeenCalledTimes(1);
    expect(onPropUnsetCallbacks.myNumber[0]).toHaveBeenCalledTimes(0);
    // with empty value
    testElement.myNumber = 0;
    expect(onPropChangedCallbacks.myNumber[0]).toHaveBeenCalledTimes(2);
    expect(onPropSetCallbacks.myNumber[0]).toHaveBeenCalledTimes(1);
    expect(onPropUnsetCallbacks.myNumber[0]).toHaveBeenCalledTimes(1);
    // test unsetting
    testElement.myNumber = null;
    expect(onPropChangedCallbacks.myNumber[0]).toHaveBeenCalledTimes(3);
    expect(onPropSetCallbacks.myNumber[0]).toHaveBeenCalledTimes(1);
    expect(onPropUnsetCallbacks.myNumber[0]).toHaveBeenCalledTimes(2);
  });

  it("calls correct tokens prop callbacks", async () => {
    document.body.innerHTML = `<test-element><p></p></test-element>`;
    const testElement = document.querySelector("test-element");
    const { onPropChangedCallbacks, onPropSetCallbacks, onPropUnsetCallbacks } =
      testElement._n_.subClass;

    // test setting
    testElement.myTokens = ["foo", "bar"];
    expect(onPropChangedCallbacks.myTokens[0]).toHaveBeenCalledTimes(1);
    expect(onPropSetCallbacks.myTokens[0]).toHaveBeenCalledTimes(1);
    expect(onPropUnsetCallbacks.myTokens[0]).toHaveBeenCalledTimes(0);
    // test empty
    testElement.myTokens = [];
    expect(onPropChangedCallbacks.myTokens[0]).toHaveBeenCalledTimes(2);
    expect(onPropSetCallbacks.myTokens[0]).toHaveBeenCalledTimes(2);
    expect(onPropUnsetCallbacks.myTokens[0]).toHaveBeenCalledTimes(0);
  });

  it("calls correct element prop callbacks", async () => {
    const p = document.createElement("p");
    const testElement = document.createElement("test-element");
    testElement.appendChild(p);
    document.body.appendChild(testElement);
    const { onPropChangedCallbacks, onPropSetCallbacks, onPropUnsetCallbacks } =
      testElement._n_.subClass;

    // test setting
    expect(onPropChangedCallbacks.pTag[0]).toHaveBeenCalledTimes(1);
    expect(onPropSetCallbacks.pTag[0]).toHaveBeenCalledTimes(1);
    expect(onPropUnsetCallbacks.pTag[0]).toHaveBeenCalledTimes(0);
    // with empty value
    testElement.pTag = null;
    expect(onPropChangedCallbacks.pTag[0]).toHaveBeenCalledTimes(2);
    expect(onPropSetCallbacks.pTag[0]).toHaveBeenCalledTimes(1);
    expect(onPropUnsetCallbacks.pTag[0]).toHaveBeenCalledTimes(1);
  });
});
