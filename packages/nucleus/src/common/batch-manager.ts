type Fn = (...args: any[]) => any;
export type DependencyName = string;
export type DependencyValue = any;
export type BatchHandler = readonly [
  readonly DependencyName[],
  Fn,
  ExecHandlerFn?
];
export type OnceUnlockedHandler = Fn;
export type BatchHandlers = BatchHandler[];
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
  onceUnlockedHandlers: OnceUnlockedHandler[] = [];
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
        // @ts-ignore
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
        execHandler.call(this.execHandlerCtx, handler, this.notifs);
      }
    }
    if (this.queuedHandlers.length === 0) {
      this.flushOnceUnlockedHandlers();
      this.tryClearNotifs();
    }
  }
  flushOnceUnlockedHandlers() {
    while (this.onceUnlockedHandlers.length > 0 && !this.isLocked) {
      // @ts-ignore
      const handler = this.onceUnlockedHandlers.shift();
      if (handler) {
        handler.call(this.execHandlerCtx, this.notifs);
      }
    }
    this.tryClearNotifs();
  }
  onceUnlocked(handler: OnceUnlockedHandler) {
    this.onceUnlockedHandlers.push(handler);
    if (!this.isLocked) {
      this.flushOnceUnlockedHandlers();
    }
  }
  tryClearNotifs() {
    if (
      this.queuedHandlers.length === 0 &&
      this.onceUnlockedHandlers.length === 0
    ) {
      this.notifs = this.clearNotifs(this.notifs);
    }
  }
}
