import {
  vi,
  describe,
  it,
  expect,
} from "@excom-dev/heft-rig/node_modules/vitest";
import { QueueManager } from "./queue-manager";
import { wait } from "./common";

const doNotCall = vi.fn(() => {
  // This should not be called
  throw new Error("This should not be called");
});

describe("queue-manager", () => {
  it("QueueManager", () => {
    const queueManager = new QueueManager();
    expect(queueManager).toBeDefined();

    // createQueue
    const queue = queueManager.createQueue("testQueue2", {
      initialValue: "initial",
    });
    expect(queue.state.status).toBe("pending");
    expect(queue.state.value).toBe("initial");
    expect(queue.config.name).toBe("testQueue2");
    expect(queue.config.initialValue).toBe("initial");
    expect(queue.config.forgetOldValue).toBe(false);

    // getQueue (new queue)
    expect(queueManager.getQueue("testQueue")).toBeDefined();
    expect(queueManager.getQueue("testQueue").state.status).toBe("pending");
    expect(queueManager.getQueue("testQueue").state.value).toBeUndefined();
    expect(queueManager.getQueue("testQueue").config.name).toBe("testQueue");
    expect(
      queueManager.getQueue("testQueue").config.initialValue,
    ).toBeUndefined();
    expect(queueManager.getQueue("testQueue").config.forgetOldValue).toBe(
      false,
    );

    // getQueue (existing queue)
    const existingQueue = queueManager.getQueue("testQueue2");
    expect(existingQueue).toBeDefined();
    expect(existingQueue.state.status).toBe("pending");
    expect(existingQueue.state.value).toBe("initial");
    expect(existingQueue.config.name).toBe("testQueue2");
    expect(existingQueue.config.initialValue).toBe("initial");
    expect(existingQueue.config.forgetOldValue).toBe(false);

    // deleteQueue
    expect(queueManager.deleteQueue("testQueue2")).toBe(true);
    expect(queueManager.queues["testQueue2"]).toBeUndefined();
  });
  it("Queue happypath", async () => {
    const queueManager = new QueueManager();
    const queue = queueManager.getQueue("testQueue", { initialValue: "foo" });

    // should initialize
    expect(queue.state.status).toBe("pending");
    expect(queue.state.value).toBe("foo");
    expect(queue.config.name).toBe("testQueue");
    expect(queue.config.initialValue).toBe("foo");
    expect(queue.config.forgetOldValue).toBe(false);

    const resolveCb = vi.fn(() => {});

    queue.onResolved(resolveCb);
    queue.onRejected(doNotCall);
    queue.onCancelled(doNotCall);

    queue.resolve("success");
    expect(resolveCb).toHaveBeenCalledTimes(1);
    expect(resolveCb).toHaveBeenCalledWith(
      {
        status: "resolved",
        value: "success",
      },
      expect.anything(),
      expect.anything(),
    );
    expect(queue.state.status).toBe("resolved");
    expect(queue.state.value).toBe("success");

    // should not call since it was resolved
    queue.reject(new Error("fail"));
    queue.cancel(new Error("cancelled"));

    // should immediately invoke callbacks if registered during active state
    const newResolvedCallback = vi.fn(() => {});
    queue.onResolved(newResolvedCallback);
    expect(newResolvedCallback).toHaveBeenCalledTimes(1);
    expect(newResolvedCallback).toHaveBeenCalledWith(
      {
        status: "resolved",
        value: "success",
      },
      {
        status: "pending",
        value: "foo",
      },
      {
        name: "testQueue",
        initialValue: "foo",
        forgetOldValue: false,
      },
    );
    queue.offResolved(newResolvedCallback);

    // should reset
    queue.reset();
    queue.offResolved(resolveCb);
    queue.offRejected(doNotCall);
    queue.offCancelled(doNotCall);
    expect(queue.state.status).toBe("pending");
    expect(queue.previousState?.status).toBe(undefined);
    expect(queue.previousState?.value).toBe(undefined);

    // should reject
    const rejectCb = vi.fn(() => {});
    queue.onResolved(doNotCall);
    queue.onCancelled(doNotCall);
    queue.onRejected(rejectCb);

    queue.reject(new Error("fail"));
    expect(rejectCb).toHaveBeenCalledTimes(1);
    expect(rejectCb).toHaveBeenCalledWith(
      {
        status: "rejected",
        value: new Error("fail"),
      },
      expect.objectContaining({ value: "foo" }),
      expect.anything(),
    );
    expect(queue.state.status).toBe("rejected");
    expect(queue.state.value.message).toBe("fail");
    queue.offRejected(rejectCb);
    queue.offResolved(doNotCall);
    queue.offCancelled(doNotCall);

    // settle promise (resolve)
    queue.reset();
    const resolveCb2 = vi.fn(() => {});
    queue.onResolved(resolveCb2);
    queue.onRejected(doNotCall);
    queue.onCancelled(doNotCall);
    queue.settle(
      new Promise((resolve) => {
        setTimeout(() => {
          resolve("final success");
        }, 1);
      }),
    );
    expect(resolveCb2).toHaveBeenCalledTimes(0);
    await wait(1);
    expect(resolveCb2).toHaveBeenCalledWith(
      {
        status: "resolved",
        value: "final success",
      },
      expect.anything(),
      expect.anything(),
    );
    expect(queue.state.status).toBe("resolved");
    expect(queue.state.value).toBe("final success");
    queue.offResolved(resolveCb2);
    queue.offRejected(doNotCall);
    queue.offCancelled(doNotCall);

    // settle promise (reject)
    queue.reset();
    const rejectCb2 = vi.fn(() => {});
    queue.onResolved(doNotCall);
    queue.onCancelled(doNotCall);
    queue.onRejected(rejectCb2);
    queue.settle(
      new Promise((_, reject) => {
        setTimeout(() => {
          reject(new Error("final fail"));
        }, 1);
      }),
    );
    expect(rejectCb2).toHaveBeenCalledTimes(0);
    await wait(1);
    expect(rejectCb2).toHaveBeenCalledWith(
      {
        status: "rejected",
        value: new Error("final fail"),
      },
      expect.anything(),
      expect.anything(),
    );
    expect(queue.state.status).toBe("rejected");
    expect(queue.state.value.message).toBe("final fail");
    queue.offRejected(rejectCb2);
    queue.offResolved(doNotCall);
    queue.offCancelled(doNotCall);

    // settle promise (cancel)
    queue.reset();
    const cancelCb2 = vi.fn(() => {});
    queue.onResolved(doNotCall);
    queue.onRejected(doNotCall);
    queue.onCancelled(cancelCb2);
    queue.settle(
      new Promise((resolve) => {
        setTimeout(() => {
          resolve("actually not");
        }, 1);
      }),
    );
    expect(cancelCb2).toHaveBeenCalledTimes(0);
    queue.cancel(new Error("cancelled"));
    expect(cancelCb2).toHaveBeenCalledTimes(1);
    await wait(1);
    expect(cancelCb2).toHaveBeenCalledWith(
      {
        status: "cancelled",
        value: new Error("cancelled"),
      },
      expect.anything(),
      expect.anything(),
    );
    expect(queue.state.status).toBe("cancelled");
    expect(queue.state.value.message).toBe("cancelled");
    queue.offCancelled(cancelCb2);
    queue.offResolved(doNotCall);
    queue.offRejected(doNotCall);

    // test once()
    queue.reset();
    const onceResolvedCb = vi.fn(() => {});
    queue.onceResolved(onceResolvedCb);
    queue.resolve("once success");
    expect(onceResolvedCb).toHaveBeenCalledTimes(1);
    expect(onceResolvedCb).toHaveBeenCalledWith(
      {
        status: "resolved",
        value: "once success",
      },
      expect.anything(),
      expect.anything(),
    );
    expect(queue.state.status).toBe("resolved");
    expect(queue.state.value).toBe("once success");
    queue.reset();
    queue.resolve("should not call again");
    expect(onceResolvedCb).toHaveBeenCalledTimes(1);
    queue.offResolved(onceResolvedCb);

    // should cancel
    queue.reset();
    const cancelCb = vi.fn(() => {});
    queue.onResolved(doNotCall);
    queue.onRejected(doNotCall);
    queue.onCancelled(cancelCb);
    queue.cancel(new Error("cancelled"));
    expect(cancelCb).toHaveBeenCalledTimes(1);
    expect(cancelCb).toHaveBeenCalledWith(
      {
        status: "cancelled",
        value: new Error("cancelled"),
      },
      expect.anything(),
      expect.anything(),
    );
    expect(queue.state.status).toBe("cancelled");
    expect(queue.state.value.message).toBe("cancelled");
    queue.offCancelled(cancelCb);
    queue.offResolved(doNotCall);
    queue.offRejected(doNotCall);
  });

  // should not track previous state if forgetOldValue is true
  it("Queue forgetOldValue", () => {
    const queueManager = new QueueManager();
    const queue = queueManager.getQueue("testQueueForget", {
      initialValue: "foo",
      forgetOldValue: true,
    });
    expect(queue.state.status).toBe("pending");
    expect(queue.state.value).toBe("foo");
    queue.resolve("success");
    expect(queue.state.status).toBe("resolved");
    expect(queue.state.value).toBe("success");
    expect(queue.previousState).toBeUndefined();
    queue.reset();
    expect(queue.state.status).toBe("pending");
    expect(queue.previousState).toBeUndefined();
    queue.reject("new error");
    expect(queue.state.status).toBe("rejected");
    expect(queue.state.value).toBe("new error");
    expect(queue.previousState).toBeUndefined();
  });
});
