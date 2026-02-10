import "../../index";
import {
  afterEach,
  describe,
  expect,
  it,
} from "@excom-dev/heft-rig/node_modules/vitest";

describe("include-content", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("defines the include-content custom element", () => {
    expect(customElements.get("include-content")).toBeTruthy();
  });
});
