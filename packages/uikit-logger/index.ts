const isNumber = (value: unknown): value is number =>
  typeof value === "number" && !Number.isNaN(value);

/** Avoid console-serializing full DOM nodes (huge, circular, slow). */
const summarizeArg = (arg: unknown): unknown => {
  if (typeof Node !== "undefined" && arg instanceof Node) {
    if (arg.nodeType === Node.ELEMENT_NODE) {
      const el = arg as Element;
      return el.id ? `<${el.localName}#${el.id}>` : `<${el.localName}>`;
    }
    return `[Node type=${arg.nodeType}]`;
  }
  return arg;
};

const defaultFormatArgs = (args: any[]) => args.map(summarizeArg);

export type UIKitLogManagerOpts = {
  namespace: string;
  level?: number;
  formatArgs?: (args: any[]) => any[];
};
export class UIKitLogManager {
  namespace: string;
  level: number;
  #privateLevel?: number;
  formatArgs: (args: any[]) => any[];
  constructor(opts: UIKitLogManagerOpts) {
    this.namespace = opts.namespace;
    const LOG_LEVEL = parseInt((import.meta as any).env.VITE_LOG_LEVEL);
    this.level = (opts.level ?? isNumber(LOG_LEVEL)) ? LOG_LEVEL : 1;
    this.formatArgs = opts.formatArgs || defaultFormatArgs;
  }
  info(...args) {
    if (this.level >= 4)
      console.log(...this.formatArgs([`${this.namespace} info: `, ...args]));
  }
  debug(...args) {
    if (this.level >= 3)
      console.log(...this.formatArgs([`${this.namespace} debug: `, ...args]));
  }
  warn(...args) {
    if (this.level >= 2)
      console.warn(...this.formatArgs([`${this.namespace} warn: `, ...args]));
  }
  error(...args) {
    if (this.level >= 1)
      console.error(...this.formatArgs([`${this.namespace} error: `, ...args]));
  }
  suppress() {
    if (this.#privateLevel !== undefined) return;
    this.#privateLevel = this.level;
    this.level = 0;
  }
  unsuppress() {
    if (this.#privateLevel === undefined) return;
    this.level = this.#privateLevel as number;
    this.#privateLevel = undefined;
  }
}
export const UIKitLogger = new UIKitLogManager({ namespace: "UIKitLogger" });
