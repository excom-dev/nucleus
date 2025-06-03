interface Queue {
  resolve: (value: unknown) => void;
  resolvedValue?: unknown;
  queueState?: "pending" | "resolved";
  callbacks: Array<(value: unknown) => void>;
}

export class SyncQueues {
  queues: Record<string, Queue> = {};
  initQueue(queueName: string, override = false) {
    if (!this.queues[queueName] || override) {
      this.queues[queueName] = {
        resolve: (value) => {
          this.queues[queueName].resolvedValue = value;
          this.queues[queueName].queueState = "resolved";
          this.queues[queueName].callbacks.forEach((cb) => cb(value));
          this.queues[queueName].callbacks = [];
        },
        resolvedValue: undefined,
        queueState: "pending",
        callbacks: [],
      };
    }
  }
  isQueueResolved(queueName: string) {
    this.initQueue(queueName);
    return this.queues[queueName].queueState === "resolved";
  }
  resetQueue(queueName: string) {
    this.initQueue(queueName, true);
  }
  resolveQueue(queueName: string, value: unknown) {
    this.queues[queueName].resolve(value);
  }
  getQueue(queueName: string) {
    this.initQueue(queueName);
    return this.queues[queueName];
  }
  enqueueCallback(queueName: string, cb: (value: unknown) => void) {
    const { queueState, resolvedValue, callbacks } = this.getQueue(queueName);
    if (queueState === "pending") {
      callbacks.push(cb);
    } else if (queueState === "resolved") {
      cb(resolvedValue);
    }
  }
}
