type Fn = (...args: any[]) => any;
export type DependencyName = string;
export type DependencyValue = any;
export type BatchHandler = readonly [
  readonly DependencyName[],
  Fn,
  ExecHandlerFn?
];
export type BatchHandlers = BatchHandler[];
export type BatchHandlersInput = ReadonlyArray<BatchHandler>;
export type Notifs = Record<DependencyName, DependencyValue>;
export type ExecHandlerFn = (handler: BatchHandler, notifs: Notifs) => any;
export type ClearNotifsFn = (notifs: Notifs) => Notifs;

function defaultExecHandler([_, fn], notifs) {
  fn.call(this, notifs);
}

export class BatchManager {
  isLocked: boolean = false;
  handlers: BatchHandlers = [];
  queuedHandlers: BatchHandlers = [];
  notifs: Notifs = {};
  execHandlerCtx?: WeakRef<any>;
  execHandler: ExecHandlerFn;
  clearNotifs: ClearNotifsFn;

  constructor({
    handlers = [],
    execHandler,
    execHandlerCtx,
    clearNotifs,
  }: {
    handlers: BatchHandlersInput;
    execHandlerCtx?: object;
    execHandler?: ExecHandlerFn;
    clearNotifs?: ClearNotifsFn;
  }) {
    this.handlers = [...handlers];
    this.notifs = {};
    this.execHandlerCtx = execHandlerCtx ? new WeakRef(execHandlerCtx) : undefined;
    this.execHandler = execHandler || defaultExecHandler;
    this.clearNotifs = clearNotifs || ((_) => ({}));
  }
  lock() {
    this.isLocked = true;
  }
  unlock() {
    this.isLocked = false;
    this.flushHandlers();
  }
  notify(dependencyName: DependencyName, dependencyValue: DependencyValue) {
    this.notifs[dependencyName] = dependencyValue;
    this.handlers.forEach((handler) => {
      if (
        handler[0].includes(dependencyName) &&
        !this.queuedHandlers.includes(handler)
      ) {
        this.queuedHandlers.push(handler);
      }
    });
    if (!this.isLocked) {
      this.flushHandlers();
    }
  }
  flushHandlers() {
    while (this.queuedHandlers.length > 0 && !this.isLocked) {
      // @ts-ignore
      const handler = this.queuedHandlers.shift();
      if (handler) {
        const execHandler = handler[2] || this.execHandler;
        execHandler.call(this.execHandlerCtx?.deref(), handler, this.notifs);
      }
    }
    if (this.queuedHandlers.length === 0) {
      this.notifs = this.clearNotifs(this.notifs);
    }
  }
}
