import { UIKitLogManager } from "../../index";
import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from "@excom-dev/heft-rig/node_modules/vitest";

describe("UIKitLogManager", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("logs error at level 1", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const manager = new UIKitLogManager({ namespace: "Test" });
    manager.level = 1;
    manager.error("err");
    expect(spy).toHaveBeenCalledWith("Test error: ", "err");
  });

  it("logs warn at level 2", () => {
    const spy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const manager = new UIKitLogManager({ namespace: "Test" });
    manager.level = 2;
    manager.warn("w");
    expect(spy).toHaveBeenCalledWith("Test warn: ", "w");
  });

  it("logs debug at level 3", () => {
    const spy = vi.spyOn(console, "log").mockImplementation(() => {});
    const manager = new UIKitLogManager({ namespace: "Test" });
    manager.level = 3;
    manager.debug("d");
    expect(spy).toHaveBeenCalledWith("Test debug: ", "d");
  });

  it("logs info at level 4", () => {
    const spy = vi.spyOn(console, "log").mockImplementation(() => {});
    const manager = new UIKitLogManager({ namespace: "Test" });
    manager.level = 4;
    manager.info("i");
    expect(spy).toHaveBeenCalledWith("Test info: ", "i");
  });

  it("suppresses log levels below threshold", () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const manager = new UIKitLogManager({ namespace: "Test" });
    manager.level = 1;
    manager.warn("hidden");
    manager.debug("hidden");
    manager.info("hidden");
    manager.error("visible");
    expect(warnSpy).not.toHaveBeenCalled();
    expect(logSpy).not.toHaveBeenCalled();
    expect(errorSpy).toHaveBeenCalledTimes(1);
  });

  it("suppress and unsuppress restores original level", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const manager = new UIKitLogManager({ namespace: "Test" });
    manager.level = 2;
    manager.suppress();
    manager.error("suppressed");
    expect(spy).not.toHaveBeenCalled();
    expect(manager.level).toBe(0);

    manager.unsuppress();
    expect(manager.level).toBe(2);
    manager.error("visible");
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("double suppress is a no-op", () => {
    const manager = new UIKitLogManager({ namespace: "Test" });
    manager.level = 3;
    manager.suppress();
    manager.suppress();
    manager.unsuppress();
    expect(manager.level).toBe(3);
  });

  it("unsuppress without suppress is a no-op", () => {
    const manager = new UIKitLogManager({ namespace: "Test" });
    manager.level = 2;
    manager.unsuppress();
    expect(manager.level).toBe(2);
  });

  it("uses custom formatArgs", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const manager = new UIKitLogManager({
      namespace: "Test",
      formatArgs: (args) => ["[CUSTOM]", ...args],
    });
    manager.level = 1;
    manager.error("boom");
    expect(spy).toHaveBeenCalledWith("[CUSTOM]", "Test error: ", "boom");
  });

  it("summarizes Element args instead of dumping the node tree", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const manager = new UIKitLogManager({ namespace: "Test" });
    manager.level = 1;
    const el = document.createElement("include-content");
    el.id = "demo";
    manager.error(el, new Error("boom"));
    expect(spy).toHaveBeenCalledWith(
      "Test error: ",
      "<include-content#demo>",
      expect.any(Error),
    );
  });
});
