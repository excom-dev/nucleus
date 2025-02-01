// @vitest-environment happy-dom
import { describe, it, expect, beforeAll, vi } from "vitest";
import { Nucleus } from "./nucleus";

describe("test-element", () => {
  beforeAll(() => {
    const TestElement = Nucleus({
      tag: "test-element",
      props: {
        myString: "string",
        myNumber: "number",
        myBoolean: "boolean",
        myTokens: "tokens",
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
    .onPropUnset("myTokens", vi.fn());
    TestElement.define();
  });
  it("calls correct string prop callbacks", async () => {
    const testElement = document.createElement("test-element");
    document.body.appendChild(testElement);
    const {onPropChangedCallbacks, onPropSetCallbacks, onPropUnsetCallbacks} = testElement._n_.subClass

    // test setting
    testElement.myString = "foo";
    expect(onPropChangedCallbacks.myString).toHaveBeenCalledTimes(1);
    expect(onPropSetCallbacks.myString).toHaveBeenCalledTimes(1);
    // with empty value
    testElement.myString = "";
    expect(onPropChangedCallbacks.myString).toHaveBeenCalledTimes(2);
    expect(onPropSetCallbacks.myString).toHaveBeenCalledTimes(1);
    // test unsetting
    testElement.myString = null;
    expect(onPropChangedCallbacks.myString).toHaveBeenCalledTimes(3);
    expect(onPropUnsetCallbacks.myString).toHaveBeenCalledTimes(1);
  });
});
