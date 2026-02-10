import { AbortableElement } from "../../index";
import { describe, expect, it } from "@excom-dev/heft-rig/node_modules/vitest";

describe("AbortableElement", () => {
  it("aborts and returns a fresh controller", () => {
    const tag = "abortable-element-test";
    if (!customElements.get(tag)) {
      AbortableElement.define(tag);
    }
    const element = document.createElement(tag) as any;
    const initial = element.abortController;
    expect(initial).toBeInstanceOf(AbortController);
    element.doAbort(element as any, "test");
    expect(initial.signal.aborted).toBe(true);
    expect(element.abortController).toBeInstanceOf(AbortController);
    expect(element.abortController).not.toBe(initial);
  });
});
