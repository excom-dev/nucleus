type Fn = (...args: any[]) => any;
export type DependencyName = string;
export type DependencyValue = any;
export type Handler = readonly [readonly DependencyName[], Fn];
export type HandlerEntries = readonly Handler[];
export type Notifs = Record<DependencyName, DependencyValue>;

export class BatchManager {
  isLocked: boolean = false;
  handlers: HandlerEntries = [];
  queuedHandlers: HandlerEntries = [];
  notifs: Notifs = {};
  execHandler: (handler: Handler, notifs: Notifs) => any;
  clearNotifs: (notifs: Notifs) => Notifs;

  constructor({
    handlers = [],
    execHandler,
    clearNotifs,
  }: {
    handlers: HandlerEntries;
    execHandler?: (handler: Handler, notifs: Notifs) => any;
    clearNotifs?: (notifs: Notifs) => Notifs;
  }) {
    this.handlers = handlers;
    this.notifs = {};
    this.execHandler = execHandler || (([_, fn], notifs) => fn(notifs));
    this.clearNotifs = clearNotifs || ((_) => ({}));
  }
  lock() {
    this.isLocked = true;
  }
  unlock() {
    if (this.isLocked) {
      this.isLocked = false;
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
    if (!this.isLocked) {
      this.flushHandlers();
    }
  }
  flushHandlers() {
    while (this.queuedHandlers.length > 0 && !this.isLocked) {
      // @ts-ignore
      const handler = this.queuedHandlers.shift();
      this.execHandler(handler, this.notifs);
    }
    if (this.queuedHandlers.length === 0) {
      this.notifs = this.clearNotifs(this.notifs);
    }
  }
}
