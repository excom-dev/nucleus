import "../../index";
import {
  afterEach,
  describe,
  expect,
  it,
} from "@excom-dev/heft-rig/node_modules/vitest";

describe("nucleus-uikit", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("registers a few shared elements", () => {
    expect(customElements.get("action-sheet")).toBeTruthy();
    expect(customElements.get("detect-browser")).toBeTruthy();
    expect(customElements.get("present-element")).toBeTruthy();
  });
});
