export type * from "./types";
import { debounce } from "throttle-debounce";
import { lexer } from "./lexer";
import { observe, unobserve } from "./observer";
import Rule from "./rule";
import type { LexedBlocks, MutationMap, QuarkOptions, Vars } from "./types";
import {
  addDollarSignToVariables,
  getQuarkHost,
  getQuarkPlainText,
} from "./utils";

export const ALL_QUARKS: Quark[] = [];
window.ALL_QUARKS = ALL_QUARKS;

export const DEFAULT_OPTIONS = {
  observe: true,
  autoRegister: true,
};

let quarkIdTotal = 0;
export default class Quark {
  id: number;
  rules: Rule[] = [];
  host: HTMLElement;
  src: string;
  hash: string;
  options: QuarkOptions;
  ruleIdTotal: number = 0;
  isRegistered: boolean = false;
  observer: MutationObserver | null = null;
  ELEMENTS_TO_MATCH: MutationMap = new Map();
  allAttrs: string[] = [];
  runRules = debounce(20, () => {
    this.run(this.ELEMENTS_TO_MATCH);
    this.ELEMENTS_TO_MATCH.clear();
  });
  childrenChangedListener = (e: CustomEvent) => {
    this.queueRunRules({ element: e.target as HTMLElement, attribute: "childList" });
  };
  queueRunRules = ({
    element,
    attribute,
  }: {
    element: HTMLElement;
    attribute: string;
  }) => {
    if (this.ELEMENTS_TO_MATCH.has(element)) {
      this.ELEMENTS_TO_MATCH.get(element).add(attribute);
    } else {
      this.ELEMENTS_TO_MATCH.set(element, new Set([attribute]));
    }
    this.runRules();
  };
  constructor({
    host,
    src,
    variables,
    options = {},
  }: {
    host: HTMLElement;
    src: string;
    variables?: Vars;
    options?: QuarkOptions;
  }) {
    this.id = quarkIdTotal;
    quarkIdTotal++;
    this.host = getQuarkHost(host);
    const { plain, hash } = getQuarkPlainText(src);
    this.src = plain;
    this.hash = hash;
    this.options = {
      ...DEFAULT_OPTIONS,
      ...options,
      variables: addDollarSignToVariables(variables ?? {}),
    };
    const lexed = lexer(this.src);
    for (let i = 0; i < lexed.length; i += 2) {
      new Rule({
        quarkInstance: this,
        selector: lexed[i] as string,
        block: lexed[i + 1] as LexedBlocks,
      });
    }

    if (this.options.autoRegister) {
      this.register();
    }
  }

  run(mutationMap: MutationMap) {
    this.rules?.forEach((rule) => {
      rule.run(mutationMap, {
        host: this.host,
        options: {
          runId: generateID(),
          ...this.options,
        },
      });
    });
  }

  runAll() {
    const mutationMap = new Map();
    mutationMap.set(this.host, new Set(["RUN_ALL"]));
    this.run(mutationMap);
  }

  register() {
    if (!this.isRegistered) {
      ALL_QUARKS.push(this);
      this.runAll();
      if (this.options.observe) {
        this.allAttrs = this.reduceAttrs();
        this.observer = observe(this.host, this.allAttrs, this.queueRunRules, this.childrenChangedListener);
        console.log("Quark: initQuark", this.allAttrs);
      }
      this.isRegistered = true;
    } else {
      throw new Error("Quark: Quark sheet already registered");
    }
  }

  unregister() {
    // remove quark from ALL_QUARKS
    const qi = ALL_QUARKS.findIndex((q) => q.hash === this.hash);
    if (qi > -1) {
      ALL_QUARKS.splice(qi, 1);
    }
    unobserve(this.host, this.observer, this.childrenChangedListener);
    this.observer = null;
    this.isRegistered = false;
  }

  private reduceAttrs = () => {
    const attrs = new Set<string>();
    this.rules.forEach((rule) => {
      rule?.attrs?.forEach((attr) => attrs.add(attr));
    });
    return Array.from(attrs);
  };
}

function generateID() {
  return Math.random().toString(36).substring(2, 10);
}
