// @vitest-environment happy-dom
import { vi, describe, it, expect } from "vitest";
import { BatchManager } from "./batch-manager";

const execHandler = ([deps, fn], notifs) => fn(deps.map((dep) => notifs[dep]));

describe("BatchManager", () => {
  it("should create a batchManager", () => {
    const batchManager = new BatchManager({ handlers: [] });
    expect(batchManager).toBeInstanceOf(BatchManager);
  });

  it("should add an handler", () => {
    const handlers = [[["foo-0"], vi.fn()]] as const;
    const batchManager = new BatchManager({ handlers, execHandler });
    expect(batchManager.handlers).toEqual(handlers);
  });

  it("should call handlers if not locked", () => {
    const handlers = [[["foo-0"], vi.fn()]] as const;
    const batchManager = new BatchManager({ handlers, execHandler });
    batchManager.notify("foo-0", "notified value");
    expect(handlers[0][1]).toHaveBeenCalledWith(["notified value"]);
  });

  it("should flush handlers when unlocked", () => {
    const handlers = [[["foo-0"], vi.fn()]] as const;
    const batchManager = new BatchManager({ handlers, execHandler });
    batchManager.lock();
    batchManager.notify("foo-0", "notified value");
    expect(handlers[0][1]).not.toHaveBeenCalled();

    batchManager.unlock();
    expect(handlers[0][1]).toHaveBeenCalledWith(["notified value"]);
  });

  it("should call handlers sequentially when notify happens during flush", () => {
    let batchManager;
    const handlers = [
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
    batchManager = new BatchManager({ handlers, execHandler });
    batchManager.lock();
    batchManager.notify("foo-0", "notified value");
    batchManager.notify("bar-1", "second value");
    batchManager.unlock();
    expect(handlers[0][1]).toHaveBeenCalledWith(["notified value"]);
    expect(handlers[1][1]).toHaveBeenCalledWith(["second value"]);
    expect(handlers[2][1]).toHaveBeenCalledWith(["third value"]);
    expect(handlers[0][1]).toHaveBeenCalledTimes(2);
    expect(handlers[1][1]).toHaveBeenCalledTimes(1);
    expect(handlers[2][1]).toHaveBeenCalledTimes(1);
  });

  it("should call handlers with latest value", () => {
    const handlers = [[["foo-0"], vi.fn()]] as const;
    const batchManager = new BatchManager({ handlers, execHandler });
    batchManager.lock();
    batchManager.notify("foo-0", "notified value");
    batchManager.notify("foo-0", "another notified value");
    batchManager.unlock();
    expect(handlers[0][1]).toHaveBeenCalledWith(["another notified value"]);
    expect(handlers[0][1]).toHaveBeenCalledTimes(1);
  });

  it("should call handlers with latest value, only once if not processed yet, handler called with object", () => {
    let batchManager;
    const handlers = [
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
            val["bar-1"] === "another real value" ? "real value" : "broken"
          );
        }),
      ],
      [["baz-2"], vi.fn()],
    ] as const;
    batchManager = new BatchManager({ handlers });
    batchManager.lock();
    batchManager.notify("foo-0", "a value");
    batchManager.unlock();
    expect(handlers[0][1]).toHaveBeenCalledWith(
      expect.objectContaining({
        "foo-0": "a value",
      })
    );
    expect(handlers[1][1]).toHaveBeenCalledWith(
      expect.objectContaining({
        "foo-0": "a value",
      })
    );
    expect(handlers[2][1]).toHaveBeenCalledWith(
      expect.objectContaining({
        "bar-1": "another real value",
      })
    );
    expect(handlers[3][1]).toHaveBeenCalledWith(
      expect.objectContaining({
        "baz-2": "real value",
      })
    );
    expect(handlers[0][1]).toHaveBeenCalledTimes(1);
    expect(handlers[1][1]).toHaveBeenCalledTimes(1);
    expect(handlers[2][1]).toHaveBeenCalledTimes(1);
  });

  it("multiple dependencies: runs handlers correctly", () => {
    const handlers = [
      [["foo-0", "bar-1"], vi.fn()],
      [["bar-1", "baz-2"], vi.fn()],
      [["baz-2"], vi.fn()],
    ] as const;
    const batchManager = new BatchManager({ handlers, execHandler });
    batchManager.lock();
    batchManager.notify("foo-0", "a value");
    batchManager.notify("bar-1", "another value");
    batchManager.notify("baz-2", "real value");
    batchManager.unlock();
    expect(handlers[0][1]).toHaveBeenCalledWith(["a value", "another value"]);
    expect(handlers[1][1]).toHaveBeenCalledWith([
      "another value",
      "real value",
    ]);
    expect(handlers[2][1]).toHaveBeenCalledWith(["real value"]);
    expect(handlers[0][1]).toHaveBeenCalledTimes(1);
    expect(handlers[1][1]).toHaveBeenCalledTimes(1);
    expect(handlers[2][1]).toHaveBeenCalledTimes(1);
  });

  it("multiple dependencies: should call handlers with latest value, only once if not processed yet", () => {
    let batchManager;
    const handlers = [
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
    batchManager = new BatchManager({ handlers, execHandler });
    batchManager.lock();
    batchManager.notify("foo-0", "a value");
    batchManager.notify("bar-1", "another value");
    batchManager.unlock();
    expect(handlers[0][1]).toHaveBeenCalledWith(["a value", "another value"]);
    expect(handlers[1][1]).toHaveBeenCalledWith(["another value", "not value"]);
    expect(handlers[2][1]).toHaveBeenCalledWith(["not value"]);
    expect(handlers[3][1]).toHaveBeenCalledWith(["real value"]);
    expect(handlers[0][1]).toHaveBeenCalledTimes(1);
    expect(handlers[1][1]).toHaveBeenCalledTimes(1);
    expect(handlers[2][1]).toHaveBeenCalledTimes(1);
    expect(handlers[3][1]).toHaveBeenCalledTimes(1);
  });

  it("multiple dependencies: preserves order of dependency values", () => {
    const handlers = [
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
    const batchManager = new BatchManager({ handlers, execHandler });
    batchManager.lock();
    batchManager.notify("foo-0", "a value");
    batchManager.notify("baz-2", "real value");
    batchManager.unlock();
    expect(handlers[0][1]).toHaveBeenCalledWith(["a value", undefined]);
    expect(handlers[1][1]).toHaveBeenCalledWith([undefined, "real value"]);
    expect(handlers[2][1]).toHaveBeenCalledWith(["real value", "a value"]);
    expect(handlers[3][1]).toHaveBeenCalledWith(["some value"]);
    expect(handlers[4][1]).toHaveBeenCalledWith([
      "new value",
      "real value",
      "a value",
    ]);
    expect(handlers[0][1]).toHaveBeenCalledTimes(2);
    expect(handlers[1][1]).toHaveBeenCalledTimes(2);
    expect(handlers[2][1]).toHaveBeenCalledTimes(1);
    expect(handlers[3][1]).toHaveBeenCalledTimes(1);
  });
});
