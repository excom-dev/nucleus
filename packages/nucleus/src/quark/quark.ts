import parse from "./parse";
import { observeNode, unobserveNode } from "./observer";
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

const reduceAST = (_obj: any): AST | AST[] | string => {
  const obj = JSON.parse(JSON.stringify(_obj));
  if (obj === null || typeof obj !== "object") {
    return obj;
  } else if (Array.isArray(obj)) {
    // @ts-ignore
    return obj.filter((o) => o.type !== "space").map((o) => reduceAST(o));
  } else {
    const val = reduceAST(obj.value);
    // @ts-ignore
    return {
      type: obj.type,
      [typeof val === "string" ? "value" : "children"]: val,
    };
  }
};

const LOG = false;
// @ts-ignore
const log = (...args) => (LOG ? console.log(...args) : undefined);

const setAttr = ({
  host,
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
      host,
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

const initQuark = ({ host, plain, hash, options }: ContextSheet) => {
  const rules = parse(plain ?? "", options?.variables || {});
  LOGGER.info("rules", rules);
  if (rules) {
    const cb = runQuark.bind(null, { rules, host, plain, hash, options });
    // const debouncedQuark = debounce(15, cb);
    cb();
    if (options.observe) {
      observeNode(host, cb);
    }
  }
};

const uninitQuark = (el: HTMLElement) => {
  const host = getQuarkHost(el);
  unobserveNode(host);
};

export const DEFAULT_OPTIONS = {
  observe: true,
};

const addDollarSignToVariables = (obj: Record<string, any>) =>
  Object.entries(obj).reduce((acc, [key, value]) => {
    acc[`$${key}`] = value;
    return acc;
  }, {} as Record<string, any>);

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
  unregister: ({ host }: { host: QuarkArgs["host"] }) => {
    uninitQuark(getQuarkHost(host) as QuarkHtmlElement);
  },
};
