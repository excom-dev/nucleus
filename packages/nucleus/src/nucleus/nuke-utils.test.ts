// @vitest-environment happy-dom

import { describe, it, expect } from "vitest";
import * as utils from "./nuke-utils";

describe("nuke-utils", () => {
  it("getLifecycleHandlers", () => {
    const mockEl = { onEventDefaultCallbacks: [() => {}] };
    const result = utils.getLifecycleHandlers(mockEl, "onEventDefaultCallbacks");
    expect(result).to.equal(mockEl.onEventDefaultCallbacks);
  });

  it("pushPropCallback", () => {
    const mockEl = {};
    const mockFn = () => {};
    utils.pushPropCallback(mockEl, "onEventDefaultCallbacks", mockFn);
    expect(mockEl.onEventDefaultCallbacks).to.deep.equal([mockFn]);
  })

    it("splicePropCallback", () => {
        const mockFn = () => {};
        const mockArr = [mockFn];
        utils.splicePropCallback(mockArr, mockFn);
        expect(mockArr).to.deep.equal([]);
    })

    it("removePropCallback", () => {
        const mockFn = () => {};
        const mockEl = { onEventDefaultCallbacks: [mockFn] };
        utils.removePropCallback(mockEl, "onEventDefaultCallbacks", mockFn);
        expect(mockEl.onEventDefaultCallbacks).to.deep.equal([]);
    })

    // TODO functionalMutator, processStateMutation
    
    it("cloneCbStruct", () => {
        const mockStruct = { a: [() => {}] };
        const result = utils.cloneCbStruct(mockStruct);
        expect(result).to.deep.equal(mockStruct);
    })
})