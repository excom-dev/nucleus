export type * from "./types";
import { debounce } from "throttle-debounce";
import { lexer, minifyScss } from "./lexer";
import { observe, unobserve } from "./observer";
import Rule from "./rule";
import type { MutationMap, QuarkOptions, Vars } from "./types";
import {
  addDollarSignToVariables,
  getQuarkHost,
  getQuarkPlainText,
} from "./utils";

export const ALL_QUARKS: Quark[] = [];
window.ALL_QUARKS = ALL_QUARKS;
const ELEMENTS_TO_MATCH: MutationMap = new Map();

const runRules = debounce(20, () => {
  ALL_QUARKS.forEach((quark) => {
    quark.run(ELEMENTS_TO_MATCH);
  });
  ELEMENTS_TO_MATCH.clear();
});

const queueRunRules = ({
  element,
  attribute,
}: {
  element: HTMLElement;
  attribute: string;
}) => {
  if (ELEMENTS_TO_MATCH.has(element)) {
    ELEMENTS_TO_MATCH.get(element).add(attribute);
  } else {
    ELEMENTS_TO_MATCH.set(element, new Set([attribute]));
  }
  runRules();
};

const reduceAllQuarksAttrs = (quarks: Quark[]) => {
  const attrs = new Set<string>();
  quarks.forEach((quark) => {
    quark.rules.forEach((rule) => {
      rule?.attrs?.forEach((attr) => attrs.add(attr));
    });
  });
  return Array.from(attrs);
};

export const DEFAULT_OPTIONS = {
  observe: true,
  autoRegister: true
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
      new Rule(this, [lexed[i], lexed[i + 1]]);
    }

    if (this.options.autoRegister) {
      this.register();
    }
  }

  run(mutationMap: MutationMap) {
    // console.log(`Quark: run: changes: id: ${this.id}`, new Map(mutationMap));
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
    console.log("Quark: runAll", this.host);
    const mutationMap = new Map();
    mutationMap.set(this.host, new Set(["RUN_ALL"]));
    this.run(mutationMap);
  }

  register() {
    ALL_QUARKS.push(this);
    this.runAll();
    if (this.options.observe) {
      const allAttrs = reduceAllQuarksAttrs(ALL_QUARKS);
      observe(queueRunRules, allAttrs);
      console.log("QUARK: initQuark", allAttrs);
    }
  }

  unregister() {
    // remove quark from ALL_QUARKS
    const qi = ALL_QUARKS.findIndex((q) => q.hash === this.hash);
    if (qi > -1) {
      ALL_QUARKS.splice(qi, 1);
    }
    // remove observer if no more quarks
    if (!ALL_QUARKS.length) {
      unobserve();
    }
  }
}

function generateID() {
  return Math.random().toString(36).substring(2, 10);
}
