import type NucleusElement from "./nucleus-element";

export const InstructionMethods = {
  resolvePromise: function (queueName: string, value?: any) {
    const queue = (this as NucleusElement)._n_.queueManager.getQueue(queueName);
    if (queue?.state?.status !== "pending") {
      queue.resolve(value);
    }
  },
  resolvePromises: function (argArray: [string, any][]) {
    argArray.forEach(([queueName, value]) => {
      InstructionMethods.resolvePromise.call(this, queueName, value);
    });
  },
  rejectPromise: function (queueName: string, value?: any) {
    const queue = (this as NucleusElement)._n_.queueManager.getQueue(queueName);
    if (queue?.state?.status !== "pending") {
      queue.reject(value);
    }
  },
  rejectPromises: function (argArray: [string, any][]) {
    argArray.forEach(([queueName, value]) => {
      InstructionMethods.rejectPromise.call(this, queueName, value);
    });
  },
  cancelPromise: function (queueName: string, value?: any) {
    const queue = (this as NucleusElement)._n_.queueManager.getQueue(queueName);
    if (queue?.state?.status !== "pending") {
      queue.cancel(value);
    }
  },
  cancelPromises: function (argArray: [string, any][]) {
    argArray.forEach(([queueName, value]) => {
      InstructionMethods.cancelPromise.call(this, queueName, value);
    });
  },
};
