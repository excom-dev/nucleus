import { describe, expect, it } from "@excom-dev/heft-rig/node_modules/vitest";
import { FetchableElement } from "./index";

describe("FetchableElement", () => {
  it("defines a custom element tag", () => {
    const tag = "fetchable-element-test";
    if (!customElements.get(tag)) {
      FetchableElement.define(tag);
    }
    expect(customElements.get(tag)).toBeTruthy();
  });
});
