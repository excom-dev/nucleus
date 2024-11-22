export type * from "./types";
import QuarkInstance from "./quark";
import { observe, unobserve } from "./observer";
import { schedulePaint } from "./paint";
import { FIELD_RESOLVERS } from "./resolvers";
import { stringToHash } from "./utils";
import type {
  AST,
  QuarkHtmlElement,
  QuarkArgs,
  ContextFieldValue,
  ContextSheet,
  MutationMap
} from "./types";
import { LOGGER } from "../common";
import { debounce } from "throttle-debounce";

const LOG = false;
// @ts-ignore
const log = (...args) => (LOG ? console.log(...args) : undefined);

export const ALL_QUARKS: QuarkInstance[] = [];
window.ALL_QUARKS = ALL_QUARKS;
const ELEMENTS_TO_MATCH: MutationMap = new Map();

const runRules = debounce(20, () => {
  ALL_QUARKS.forEach((quark) => {
    quark.run(ELEMENTS_TO_MATCH);
  })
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

const reduceAllQuarksAttrs = (quarks: QuarkInstance[]) => {
  const attrs = new Set<string>();
  quarks.forEach((quark) => {
    quark.rules.forEach((rule) => {
      rule?.attrs?.forEach((attr) => attrs.add(attr));
    });
  });
  return Array.from(attrs);
};

const initQuark = ({ host, plain, hash, options }: ContextSheet) => {
  const quark = new QuarkInstance({ host, src: plain ?? "", hash, options });
  ALL_QUARKS.push(quark);
  quark.runAll();
  if (options.observe) {
    const allAttrs = reduceAllQuarksAttrs(ALL_QUARKS);
    observe(queueRunRules, allAttrs);
    console.log("QUARK: initQuark", allAttrs);
  }
  return {
    run: () => {
      quark.runAll();
    },
    unregister: () => {
      // remove quark from ALL_QUARKS
      const qi = ALL_QUARKS.findIndex((q) => q.hash === hash);
      if (qi > -1) {
        ALL_QUARKS.splice(qi, 1);
      }
      // remove observer if no more quarks
      if (!ALL_QUARKS.length) {
        unobserve();
      }
    },
  };
};

export const DEFAULT_OPTIONS = {
  observe: true,
};

const addDollarSignToVariables = (obj: Record<string, any>) =>
  Object.entries(obj).reduce((acc, [key, value]) => {
    acc[`$${key}`] = value;
    return acc;
  }, {} as Record<string, any>);

const getQuarkHost = (el: Element | null): HTMLElement =>
  ((["HTML", "HEAD", "BODY"].includes((el as QuarkHtmlElement)?.tagName)
    ? document.body
    : el) ?? document.body) as HTMLElement;

const getQuarkPlainText = (sheet: string) => {
  const plain = sheet?.replace(/\s\s|\n/g, "") ?? "";
  return {
    plain,
    hash: stringToHash(plain),
  };
};

export const Quark = {
  run: (args: QuarkArgs) =>
    initQuark({
      host: getQuarkHost(args.host),
      ...getQuarkPlainText(args.sheet),
      options: {
        ...DEFAULT_OPTIONS,
        observe: false,
        variables: addDollarSignToVariables(args.variables ?? {}),
      },
    }),
  register: (args: QuarkArgs) =>
    initQuark({
      host: getQuarkHost(args.host),
      ...getQuarkPlainText(args.sheet),
      options: {
        ...DEFAULT_OPTIONS,
        variables: addDollarSignToVariables(args.variables ?? {}),
      },
    }),
};
