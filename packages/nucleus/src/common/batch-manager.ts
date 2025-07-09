type Fn = (...args: any[]) => any;
export type DependencyName = string;
export type DependencyValue = any;
export type BatchHandler = readonly [
  readonly DependencyName[],
  Fn,
  ExecHandlerFn?
];
export type BatchHandlers = BatchHandler[];
export type Notifs = Record<DependencyName, DependencyValue>;
export type ExecHandlerFn = (handler: BatchHandler, notifs: Notifs) => any;
export type ClearNotifsFn = (notifs: Notifs) => Notifs;

function defaultExecHandler([_, fn], notifs) {
  fn.call(this, notifs);
}

export class BatchManager {
  lockLevel: number = 0;
  handlers: BatchHandlers = [];
  queuedHandlers: BatchHandlers = [];
  notifs: Notifs = {};
  execHandlerCtx?: any;
  execHandler: ExecHandlerFn;
  clearNotifs: ClearNotifsFn;

  constructor({
    handlers = [],
    execHandler,
    execHandlerCtx,
    clearNotifs,
  }: {
    handlers: BatchHandlers;
    execHandlerCtx?: any;
    execHandler?: ExecHandlerFn;
    clearNotifs?: ClearNotifsFn;
  }) {
    this.handlers = handlers;
    this.notifs = {};
    this.execHandlerCtx = execHandlerCtx;
    this.execHandler = execHandler || defaultExecHandler;
    this.clearNotifs = clearNotifs || ((_) => ({}));
  }
  lock() {
    this.lockLevel++;
  }
  unlock() {
    if (this.lockLevel > 0) {
      this.lockLevel--;
    }
    if (this.lockLevel === 0) {
      this.flushHandlers();
    }
  }
  notify(dependencyName: DependencyName, dependencyValue: DependencyValue) {
    this.notifs[dependencyName] = dependencyValue;
    this.handlers.forEach((handler) => {
      if (
        handler[0].includes(dependencyName) &&
        !this.queuedHandlers.includes(handler)
      ) {
        // @ts-ignore
        this.queuedHandlers.push(handler);
      }
    });
    if (this.lockLevel === 0) {
      this.flushHandlers();
    }
  }
  flushHandlers() {
    while (this.queuedHandlers.length > 0 && this.lockLevel === 0) {
      // @ts-ignore
      const handler = this.queuedHandlers.shift();
      if (handler) {
        const execHandler = handler[2] || this.execHandler;
        execHandler.call(this.execHandlerCtx, handler, this.notifs);
      }
    }
    if (this.queuedHandlers.length === 0) {
      this.notifs = this.clearNotifs(this.notifs);
    }
  }
}
