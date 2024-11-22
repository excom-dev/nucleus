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
} from "./types";
import { LOGGER } from "../common";
import { debounce } from "throttle-debounce";

const LOG = false;
// @ts-ignore
const log = (...args) => (LOG ? console.log(...args) : undefined);

export const ALL_QUARKS: QuarkInstance[] = [];
window.ALL_QUARKS = ALL_QUARKS;
const ATTR_ELEMENTS_TO_MATCH = new Set<HTMLElement>();
const CL_ELEMENTS_TO_MATCH = new Set<HTMLElement>();

const runRules = debounce(20, () => {
  const attrElements = Array.from(ATTR_ELEMENTS_TO_MATCH);
  const clElements = Array.from(CL_ELEMENTS_TO_MATCH);
  const quarksToRunHost = new Set<QuarkInstance>();
  clElements.forEach((element) => {
    ALL_QUARKS.forEach((quark) => {
      if (quark.host.contains(element)) {
        quarksToRunHost.add(quark);
        quark.run({ host: element })
      }
    });
  });
  ALL_QUARKS.forEach((quark) => {
    if (!quarksToRunHost.has(quark)) {
      quark.run({ elements: attrElements });
    }
  });
  console.log(`QUARK: runRules - running rules. ${quarksToRunHost.size} "all" runs`, ALL_QUARKS);
  ATTR_ELEMENTS_TO_MATCH.clear();
  CL_ELEMENTS_TO_MATCH.clear();
});

const queueRunRules = ({
  element,
  type,
}: {
  element: HTMLElement;
  type: "childList" | "attributes";
}) => {
  // console.log("Quark: queueRunRules", element);
  if (type === "childList") {
    CL_ELEMENTS_TO_MATCH.add(element);
    runRules();
  } else if (type === "attributes") {
    ATTR_ELEMENTS_TO_MATCH.add(element);
    runRules();
  }
};

const reduceAllQuarksAttrs = (quarks: QuarkInstance[]) => {
  const attrs = new Set<string>();
  quarks.forEach((quark) => {
    quark.rules.forEach((rule) => {
      rule?.attrs?.forEach((attr) => attrs.add(attr));
    });
  });
  return Array.from(attrs);
}

const initQuark = ({ host, plain, hash, options }: ContextSheet) => {
  const quark = new QuarkInstance({ host, src: plain ?? "", hash, options });
  ALL_QUARKS.push(quark);
  quark.run({ scope: host });
  if (options.observe) {
    const allAttrs = reduceAllQuarksAttrs(ALL_QUARKS);
    observe(queueRunRules, allAttrs);
    console.log("QUARK: initQuark", allAttrs);
  }
  return {
    run: () => {
      quark.run({ scope: host });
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
