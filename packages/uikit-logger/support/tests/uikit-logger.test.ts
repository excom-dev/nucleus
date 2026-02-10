import { UIKitLogManager } from "../../index";
import {
  describe,
  expect,
  it,
  vi,
} from "@excom-dev/heft-rig/node_modules/vitest";

describe("UIKitLogManager", () => {
  it("logs based on level", () => {
    // logs based on level
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const manager = new UIKitLogManager({ namespace: "Test" });
    manager.level = 2;
    manager.warn("warning");
    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
  });
});
