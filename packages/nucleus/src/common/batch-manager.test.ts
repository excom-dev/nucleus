// @vitest-environment happy-dom
import { vi, describe, it, expect } from "vitest";
import { BatchManager } from "./batch-manager";

describe("BatchManager", () => {
  it("should create a batchManager", () => {
    const batchManager = new BatchManager();
    expect(batchManager).toBeInstanceOf(BatchManager);
  });

  it("should add an effect", () => {
    const effects = [[["foo-0"], vi.fn()]] as const;
    const batchManager = new BatchManager(effects);
    expect(batchManager.effects).toEqual(effects);
  });

  it("should call effects if not locked", () => {
    const effects = [[["foo-0"], vi.fn()]] as const;
    const batchManager = new BatchManager(effects);
    batchManager.notify("foo-0", "notified value");
    expect(effects[0][1]).toHaveBeenCalledWith(["notified value"]);
  });

  it("should flush effects when unlocked", () => {
    const effects = [[["foo-0"], vi.fn()]] as const;
    const batchManager = new BatchManager(effects);
    batchManager.lock();
    batchManager.notify("foo-0", "notified value");
    expect(effects[0][1]).not.toHaveBeenCalled();

    batchManager.unlock();
    expect(effects[0][1]).toHaveBeenCalledWith(["notified value"]);
  });

  it("should call effects sequentially when notify happens during flush", () => {
    let batchManager;
    const effects = [
      [["foo-0"], vi.fn()],
      [
        ["bar-1"],
        vi.fn(() => {
          batchManager.notify("foo-0", "notified value");
          batchManager.notify("baz-2", "third value");
        }),
      ],
      [["baz-2"], vi.fn()],
    ] as const;
    batchManager = new BatchManager(effects);
    batchManager.lock();
    batchManager.notify("foo-0", "notified value");
    batchManager.notify("bar-1", "second value");
    batchManager.unlock();
    expect(effects[0][1]).toHaveBeenCalledWith(["notified value"]);
    expect(effects[1][1]).toHaveBeenCalledWith(["second value"]);
    expect(effects[2][1]).toHaveBeenCalledWith(["third value"]);
    expect(effects[0][1]).toHaveBeenCalledTimes(2);
    expect(effects[1][1]).toHaveBeenCalledTimes(1);
    expect(effects[2][1]).toHaveBeenCalledTimes(1);
  });

  it("should call effects with latest value", () => {
    const effects = [[["foo-0"], vi.fn()]] as const;
    const batchManager = new BatchManager(effects);
    batchManager.lock();
    batchManager.notify("foo-0", "notified value");
    batchManager.notify("foo-0", "another notified value");
    batchManager.unlock();
    expect(effects[0][1]).toHaveBeenCalledWith(["another notified value"]);
    expect(effects[0][1]).toHaveBeenCalledTimes(1);
  });

  it("should call effects with latest value, only once if not processed yet", () => {
    let batchManager;
    const effects = [
      [
        ["foo-0"],
        vi.fn(() => {
          batchManager.lock();
          batchManager.notify("bar-1", "another value");
          batchManager.notify("baz-2", "not value");
          batchManager.unlock();
        }),
      ],
      [
        ["foo-0"],
        vi.fn(() => {
          batchManager.notify("bar-1", "another real value");
        }),
      ],
      [
        ["bar-1"],
        vi.fn((val) => {
          batchManager.notify(
            "baz-2",
            val[0] === "another real value" ? "real value" : "broken"
          );
        }),
      ],
      [["baz-2"], vi.fn()],
    ] as const;
    batchManager = new BatchManager(effects);
    batchManager.lock();
    batchManager.notify("foo-0", "a value");
    batchManager.unlock();
    expect(effects[0][1]).toHaveBeenCalledWith(["a value"]);
    expect(effects[1][1]).toHaveBeenCalledWith(["a value"]);
    expect(effects[2][1]).toHaveBeenCalledWith(["another real value"]);
    expect(effects[3][1]).toHaveBeenCalledWith(["real value"]);
    expect(effects[0][1]).toHaveBeenCalledTimes(1);
    expect(effects[1][1]).toHaveBeenCalledTimes(1);
    expect(effects[2][1]).toHaveBeenCalledTimes(1);
  });

  it("multiple dependencies: runs effects correctly", () => {
    const effects = [
      [["foo-0", "bar-1"], vi.fn()],
      [["bar-1", "baz-2"], vi.fn()],
      [["baz-2"], vi.fn()],
    ] as const;
    const batchManager = new BatchManager(effects);
    batchManager.lock();
    batchManager.notify("foo-0", "a value");
    batchManager.notify("bar-1", "another value");
    batchManager.notify("baz-2", "real value");
    batchManager.unlock();
    expect(effects[0][1]).toHaveBeenCalledWith(["a value", "another value"]);
    expect(effects[1][1]).toHaveBeenCalledWith(["another value", "real value"]);
    expect(effects[2][1]).toHaveBeenCalledWith(["real value"]);
    expect(effects[0][1]).toHaveBeenCalledTimes(1);
    expect(effects[1][1]).toHaveBeenCalledTimes(1);
    expect(effects[2][1]).toHaveBeenCalledTimes(1);
  });

  it("multiple dependencies: should call effects with latest value, only once if not processed yet", () => {
    let batchManager;
    const effects = [
      [
        ["foo-0", "bar-1"],
        vi.fn(() => {
          batchManager.lock();
          batchManager.notify("foobar-3", "another value");
          batchManager.notify("baz-2", "not value");
          batchManager.unlock();
        }),
      ],
      [
        ["bar-1", "baz-2"],
        vi.fn(() => {
          batchManager.notify("foobar-3", "real value");
        }),
      ],
      [["baz-2"], vi.fn()],
      [["foobar-3"], vi.fn()],
    ] as const;
    batchManager = new BatchManager(effects);
    batchManager.lock();
    batchManager.notify("foo-0", "a value");
    batchManager.notify("bar-1", "another value");
    batchManager.unlock();
    expect(effects[0][1]).toHaveBeenCalledWith(["a value", "another value"]);
    expect(effects[1][1]).toHaveBeenCalledWith(["another value", "not value"]);
    expect(effects[2][1]).toHaveBeenCalledWith(["not value"]);
    expect(effects[3][1]).toHaveBeenCalledWith(["real value"]);
    expect(effects[0][1]).toHaveBeenCalledTimes(1);
    expect(effects[1][1]).toHaveBeenCalledTimes(1);
    expect(effects[2][1]).toHaveBeenCalledTimes(1);
    expect(effects[3][1]).toHaveBeenCalledTimes(1);
  });

  it("multiple dependencies: preserves order of dependency values", () => {
    const effects = [
      [["foo-0", "bar-1"], vi.fn()],
      [["bar-1", "baz-2"], vi.fn()],
      [
        ["baz-2", "foo-0"],
        vi.fn(() => {
          batchManager.notify("foobar-3", "some value");
        }),
      ],
      [
        ["foobar-3"],
        vi.fn(() => {
          batchManager.notify("bar-1", "new value");
        }),
      ],
      [["bar-1", "baz-2", "foo-0"], vi.fn()],
    ] as const;
    const batchManager = new BatchManager(effects);
    batchManager.lock();
    batchManager.notify("foo-0", "a value");
    batchManager.notify("baz-2", "real value");
    batchManager.unlock();
    expect(effects[0][1]).toHaveBeenCalledWith(["a value", undefined]);
    expect(effects[1][1]).toHaveBeenCalledWith([undefined, "real value"]);
    expect(effects[2][1]).toHaveBeenCalledWith(["real value", "a value"]);
    expect(effects[3][1]).toHaveBeenCalledWith(["some value"]);
    expect(effects[4][1]).toHaveBeenCalledWith([
      "new value",
      "real value",
      "a value",
    ]);
    expect(effects[0][1]).toHaveBeenCalledTimes(2);
    expect(effects[1][1]).toHaveBeenCalledTimes(2);
    expect(effects[2][1]).toHaveBeenCalledTimes(1);
    expect(effects[3][1]).toHaveBeenCalledTimes(1);
  });
});
