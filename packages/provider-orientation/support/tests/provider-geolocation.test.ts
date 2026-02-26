import {
  afterEach,
  describe,
  expect,
  it,
} from "@excom-dev/heft-rig/node_modules/vitest";
import "../../index";

describe("provider-orientation", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });
  it("instantiates successfully", async () => {
    const providerOrientation = document.createElement("provider-orientation");
    document.body.appendChild(providerOrientation);
    expect(providerOrientation).toBeTruthy();
    expect(providerOrientation.isPaused).toBe(false);
  });
});
