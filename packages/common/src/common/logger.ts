import { isNumber } from "./utils";

export type LogManagerOpts = {
  namespace: string;
  level?: number;
  formatArgs?: (args: any[]) => any[];
};
export class LogManager {
  namespace: string;
  level: number;
  formatArgs: (args: any[]) => any[];
  constructor(opts: LogManagerOpts) {
    this.namespace = opts.namespace;
    const LOG_LEVEL = parseInt((import.meta as any).env.VITE_LOG_LEVEL);
    this.level = opts.level ?? isNumber(LOG_LEVEL) ? LOG_LEVEL : 1;
    this.formatArgs = opts.formatArgs || ((args) => args);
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
}
export const CommonLogger = new LogManager({ namespace: "CommonLogger" });
