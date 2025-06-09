import { toArray } from "./index";

type QueueName = string;
type QueueState = "pending" | "cancelled" | "resolved" | "rejected";
type Fn = (...args: any[]) => any;

export class Queue {
  name?: QueueName;
  initValue: unknown;
  value: unknown;
  state: QueueState;
  callbacks: { [key in QueueState]: Array<Fn> };

  constructor(opts?: { name: QueueName }) {
    this.name = opts?.name;
    this.callbacks = {
      pending: [],
      cancelled: [],
      resolved: [],
      rejected: [],
    };
  }

  onPending(cb: Fn | Fn[]) {
    return this._on("pending", cb);
  }
  offPending(cb: Fn | Fn[]) {
    return this._off("pending", cb);
  }
  oncePending(cb: Fn | Fn[]) {
    return this._once("pending", cb);
  }
  init(initValue: unknown = this.initValue) {
    this.initValue = initValue;
    return this._changeState("pending", initValue);
  }
  onCancelled(cb: Fn | Fn[]) {
    return this._on("cancelled", cb);
  }
  offCancelled(cb: Fn | Fn[]) {
    return this._off("cancelled", cb);
  }
  onceCancelled(cb: Fn | Fn[]) {
    return this._once("cancelled", cb);
  }
  cancel(value?: unknown) {
    return this._changeState("cancelled", value);
  }
  onResolved(cb: Fn | Fn[]) {
    return this._on("resolved", cb);
  }
  offResolved(cb: Fn | Fn[]) {
    return this._off("resolved", cb);
  }
  onceResolved(cb: Fn | Fn[]) {
    return this._once("resolved", cb);
  }
  resolve(value: unknown) {
    if (value instanceof Promise) {
      value
        .then((value) => this._changeState("resolved", value))
        .catch((error) => this._changeState("rejected", error));
      return this;
    } else {
      return this._changeState("resolved", value);
    }
  }
  onRejected(cb: Fn | Fn[]) {
    return this._on("rejected", cb);
  }
  offRejected(cb: Fn | Fn[]) {
    return this._off("rejected", cb);
  }
  onceRejected(cb: Fn | Fn[]) {
    return this._once("rejected", cb);
  }
  reject(value: unknown) {
    return this._changeState("rejected", value);
  }
  private _on(stateName: QueueState, _cbs: Fn | Fn[]) {
    const callbacks = toArray(_cbs);
    callbacks.forEach((cb) => {
      if (!this.callbacks[stateName].includes(cb)) {
        this.callbacks[stateName].push(cb);
      }
      if (this.state === stateName) {
        cb(this.value);
      }
    });
    return this;
  }
  private _off(stateName: QueueState, _cbs: Fn | Fn[]) {
    const callbacks = toArray(_cbs);
    this.callbacks[stateName] = this.callbacks[stateName].filter(
      (cb) => !callbacks.includes(cb)
    );
    return this;
  }
  private _once(stateName: QueueState, _cbs: Fn | Fn[]) {
    const callbacks = toArray(_cbs);
    const onceCb = (...args: any[]) => {
      callbacks.forEach((cb) => cb(...args));
      this._off(stateName, onceCb);
    };
    return this._on(stateName, onceCb);
  }
  private _changeState(stateName: QueueState, value?: unknown) {
    if (
      stateName === "pending"
        ? this.state !== "pending"
        : this.state === "pending"
    ) {
      this.value = value;
      this.state = stateName;
      // This cloning is to prevent strange behavior if the callback
      // calls `.offResolved` or similar inside itself.
      [...this.callbacks[stateName]].forEach((cb) => cb(value));
    }
    return this;
  }
}
// Unlike promises, this queue system will to resolve callbacks synchronously
// either immediately on enqueue (if queue is already resolved) or immediately
// after the queue is resolved, without pushing the callbacks to a microtask
// like promises do.
// This queue system also implements a "cancel" functionality.
export class QueueManager {
  queues: Record<QueueName, Queue> = {};
  createQueue(queueName: QueueName, initValue?: unknown) {
    if (this.queues[queueName]) {
      this.queues[queueName].cancel();
    }
    this.queues[queueName] = new Queue({ name: queueName }).init(initValue);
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
  getQueue(queueName: QueueName, initValue?: unknown) {
    return this.queues[queueName] || this.createQueue(queueName, initValue);
  }
}
