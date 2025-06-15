type Fn = (...args: any) => any;

export class Transition {
  resolve?: Fn = undefined;
  reject?: Fn = undefined;
  promise?: Promise<any> = undefined;
  constructor() {
    this.init();
  }
  private init() {
    this.resolve = undefined;
    this.reject = undefined;
    this.promise = new Promise((resolve, reject) => {
      this.resolve = resolve;
      this.reject = reject;
    });
  }
  // promise
  start(cb?: Fn) {
    const promise = this.promise;
    document.startViewTransition(() => {
      cb?.();
      return promise;
    });
    return this;
  }
  // transition
  end() {
    this.resolve();
    this.init();
    return this;
  }
}
