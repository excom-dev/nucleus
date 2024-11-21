export type * from "./types";
import parse from "./parse";
import QuarkInstance from "./quark";
import { observe, unobserve } from "./observer";
import { schedulePaint } from "./paint";
import { FIELD_RESOLVERS } from "./resolvers";
import { stringToHash } from "./utils";
import type {
  AST,
  QuarkHtmlElement,
  Rule,
  QuarkArgs,
  ContextFieldValue,
  ContextSheet,
} from "./types";
import { LOGGER } from "../common";
import { debounce } from "throttle-debounce";

const LOG = false;
// @ts-ignore
const log = (...args) => (LOG ? console.log(...args) : undefined);

const setAttr = ({
  element,
  plain,
  hash,
  key,
  value,
  options,
}: ContextFieldValue): void => {
  schedulePaint(() => {
    // @ts-ignore
    (FIELD_RESOLVERS[key] ?? FIELD_RESOLVERS.default)?.({
      element,
      plain,
      hash,
      key,
      value,
      options,
    });
  });
};

const runQuark = ({
  rules,
  host,
  plain,
  hash,
  options,
}: ContextSheet & { rules: Rule[] }) => {
  rules?.forEach((rule) => {
    const { selector, block, variables } = rule;
    [
      ...host?.querySelectorAll(selector),
      // this is needed because host needs to be able to match itself
      // for example, ".my-element" will not match if host is "div.my-element"
      // but the above will work if selecting ".my-element span" for some reason
      host.matches(selector) ? host : undefined,
    ]
      .filter(Boolean)
      .forEach((matchedElement) => {
        Object.entries(block ?? {}).forEach(([key, value]) => {
          setAttr({
            host,
            element: matchedElement as QuarkHtmlElement,
            plain,
            hash,
            key,
            value,
            options: {
              ...options,
              variables: {
                ...options?.variables,
                ...variables,
              },
            },
          });
        });
      });
  });
};

export const ALL_QUARKS: QuarkInstance[] = [];
window._debug_quarks = ALL_QUARKS;
const ATTR_ELEMENTS_TO_MATCH = new Set<HTMLElement>();
const CL_ELEMENTS_TO_MATCH = new Set<HTMLElement>();
const runAllRules = debounce(20, () => {
  const attrElements = Array.from(ATTR_ELEMENTS_TO_MATCH);
  const clElements = Array.from(CL_ELEMENTS_TO_MATCH);
  const quarksToRunAll = new Set<QuarkInstance>();
  clElements.forEach((element) => {
    ALL_QUARKS.forEach((quark) => {
      if (quark.host.contains(element)) {
        quarksToRunAll.add(quark);
      }
    });
  });
  ALL_QUARKS.forEach((quark) => {
    if (quarksToRunAll.has(quark)) {
      quark.run({ all: true });
    } else {
      quark.run({ elements: attrElements });
    }
  });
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
    runAllRules();
  } else if (type === "attributes") {
    ATTR_ELEMENTS_TO_MATCH.add(element);
    runAllRules();
  }
};

const initQuark = ({ host, plain, hash, options }: ContextSheet) => {
  const quark = new QuarkInstance({ host, src: plain ?? "", hash, options });
  ALL_QUARKS.push(quark);
  quark.run({ all: true });
  if (options.observe) {
    observe(queueRunRules);
  }
  return {
    run: () => {
      quark.run({ all: true });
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
