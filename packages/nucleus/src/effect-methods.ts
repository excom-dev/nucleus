import type { NucleusElement as NucleusElementType } from "./nucleus-element";

export const EffectMethods = {
  resolvePromise: function (queueName: string, value?: any) {
    const queue = (this as NucleusElementType)._n_.queueManager.getQueue(
      queueName
    );
    if (queue?.state?.status !== "pending") {
      queue.resolve(value);
    }
  },
  resolvePromises: function (argArray: [string, any][]) {
    argArray.forEach(([queueName, value]) => {
      EffectMethods.resolvePromise.call(this, queueName, value);
    });
  },
  rejectPromise: function (queueName: string, value?: any) {
    const queue = (this as NucleusElementType)._n_.queueManager.getQueue(
      queueName
    );
    if (queue?.state?.status !== "pending") {
      queue.reject(value);
    }
  },
  rejectPromises: function (argArray: [string, any][]) {
    argArray.forEach(([queueName, value]) => {
      EffectMethods.rejectPromise.call(this, queueName, value);
    });
  },
  cancelPromise: function (queueName: string, value?: any) {
    const queue = (this as NucleusElementType)._n_.queueManager.getQueue(
      queueName
    );
    if (queue?.state?.status !== "pending") {
      queue.cancel(value);
    }
  },
  cancelPromises: function (argArray: [string, any][]) {
    argArray.forEach(([queueName, value]) => {
      EffectMethods.cancelPromise.call(this, queueName, value);
    });
  },
};
