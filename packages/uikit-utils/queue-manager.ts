import { toArray } from "./common";

type QueueName = string;
type QueueStatus =
  | "pending"
  | "settling"
  | "cancelled"
  | "resolved"
  | "rejected";
type State = { status: QueueStatus; value?: any };
type Config = {
  name?: QueueName;
  initialValue?: any;
  forgetOldValue?: boolean;
};
type QueueCallback = (
  state: State,
  previousState: State | undefined,
  config: Config
) => any;
type OneOrManyCbs = QueueCallback | QueueCallback[];

export class Queue {
  config: Config;
  previousState: State;
  state: State;
  callbacks: {
    [key in QueueStatus]: Array<QueueCallback>;
  } = {
    pending: [],
    settling: [],
    cancelled: [],
    resolved: [],
    rejected: [],
  };
  waitingStates = ["pending", "settling"];
  finishedStates = ["resolved", "rejected", "cancelled"];

  constructor(opts?: Config) {
    this.init(opts);
  }
  private init(opts: Config = {}) {
    this.config = {
      name: opts?.name,
      initialValue: opts?.initialValue,
      forgetOldValue: opts?.forgetOldValue ?? false,
    };
    // need to wipe these to prevent memory leaks
    // @ts-expect-error - these are set in the subsequent call to _changeState
    this.state = undefined;
    // @ts-expect-error - these are set in the subsequent call to _changeState
    this.previousState = undefined;
    return this._changeState({ status: "pending", value: opts?.initialValue });
  }

  onPending(cbs: OneOrManyCbs) {
    return this._on("pending", cbs);
  }
  offPending(cbs: OneOrManyCbs) {
    return this._off("pending", cbs);
  }
  oncePending(cbs: OneOrManyCbs) {
    return this._once("pending", cbs);
  }
  reset(opts: Config = this.config) {
    this.cancel();
    this.init(opts);
    return this;
  }
  onResolved(cbs: OneOrManyCbs) {
    return this._on("resolved", cbs);
  }
  offResolved(cbs: OneOrManyCbs) {
    return this._off("resolved", cbs);
  }
  onceResolved(cbs: OneOrManyCbs) {
    return this._once("resolved", cbs);
  }
  resolve(value?: any) {
    return this._changeState({ status: "resolved", value });
  }
  onRejected(cbs: OneOrManyCbs) {
    return this._on("rejected", cbs);
  }
  offRejected(cbs: OneOrManyCbs) {
    return this._off("rejected", cbs);
  }
  onceRejected(cbs: OneOrManyCbs) {
    return this._once("rejected", cbs);
  }
  reject(value?: any) {
    return this._changeState({ status: "rejected", value });
  }
  onCancelled(cbs: OneOrManyCbs) {
    return this._on("cancelled", cbs);
  }
  offCancelled(cbs: OneOrManyCbs) {
    return this._off("cancelled", cbs);
  }
  onceCancelled(cbs: OneOrManyCbs) {
    return this._once("cancelled", cbs);
  }
  cancel(value?: any) {
    return this._changeState({ status: "cancelled", value });
  }
  onSettling(cbs: OneOrManyCbs) {
    return this._on("settling", cbs);
  }
  offSettling(cbs: OneOrManyCbs) {
    return this._off("settling", cbs);
  }
  onceSettling(cbs: OneOrManyCbs) {
    return this._once("settling", cbs);
  }
  settle(syncOrAsyncValue?: any) {
    if (syncOrAsyncValue instanceof Promise) {
      this._changeState({ status: "settling", value: syncOrAsyncValue });
      syncOrAsyncValue
        .then(
          (v) =>
            // ensure promise is still the same and queue is not finished
            this.state.value === syncOrAsyncValue &&
            !this.isFinished(this?.state?.status) &&
            this._changeState({ status: "resolved", value: v })
        )
        .catch(
          (v) =>
            // ensure promise is still the same and queue is not finished
            this.state.value === syncOrAsyncValue &&
            !this.isFinished(this?.state?.status) &&
            this._changeState({ status: "rejected", value: v })
        );
      return this;
    } else if (!this.isFinished(this?.state?.status)) {
      return this._changeState({ status: "resolved", value: syncOrAsyncValue });
    } else {
      return this;
    }
  }
  private _on(status: QueueStatus, _cbs: OneOrManyCbs) {
    const callbacks = toArray(_cbs);
    callbacks.forEach((cb) => {
      if (!this.callbacks[status].includes(cb)) {
        this.callbacks[status].push(cb);
      }
      if (this.state.status === status) {
        cb(this.state, this.previousState, this.config);
      }
    });
    return this;
  }
  private _off(status: QueueStatus, _cbs: OneOrManyCbs) {
    const callbacks = toArray(_cbs);
    this.callbacks[status] = this.callbacks[status].filter(
      (cb) => !callbacks.includes(cb)
    );
    return this;
  }
  private _once(status: QueueStatus, _cbs: OneOrManyCbs) {
    const callbacks = toArray(_cbs);
    const onceCb = () => {
      callbacks.forEach((cb) =>
        cb(this.state, this.previousState, this.config)
      );
      this._off(status, onceCb);
    };
    return this._on(status, onceCb);
  }
  private _changeState({
    status,
    value,
  }: {
    status: QueueStatus;
    value?: any;
  }) {
    if (this.isFinished(this?.state?.status) && status === "settling") {
      // if trying to move from finished state to settling, do nothing
      return this;
    }
    if (this.isWaiting(status) || this.isWaiting(this?.state?.status)) {
      if (!this.config?.forgetOldValue) {
        this.previousState = { ...this.state };
      }
      this.state = {
        value,
        status,
      };
      // This cloning is to prevent strange behavior if the callback
      // calls `.offResolved` or similar inside itself.
      [...this.callbacks[status]].forEach((cb) =>
        cb(this.state, this.previousState, this.config)
      );
    }
    return this;
  }

  private isFinished(status: QueueStatus) {
    return this.finishedStates.includes(status);
  }

  private isWaiting(status: QueueStatus) {
    return this.waitingStates.includes(status);
  }
}
// Unlike promises, this queue system will to resolve callbacks synchronously
// either immediately on enqueue (if queue is already resolved) or immediately
// after the queue is resolved, without pushing the callbacks to a microtask
// like promises do.
// This queue system also implements a "cancel" functionality.
export class QueueManager {
  queues: Record<QueueName, Queue> = {};
  createQueue(queueName: QueueName, initialConf: Config = {}) {
    if (this.queues[queueName]) {
      this.queues[queueName].cancel();
    }
    this.queues[queueName] = new Queue({ name: queueName, ...initialConf });
    return this.queues[queueName];
  }
  deleteQueue(queueName: QueueName) {
    if (this.queues[queueName]) {
      this.queues[queueName].cancel();
      delete this.queues[queueName];
      return true;
    } else {
      return false;
    }
  }
  getQueue(queueName: QueueName, initialConf?: Config) {
    return this.queues[queueName] || this.createQueue(queueName, initialConf);
  }
}
