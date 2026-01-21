export * from "./types";
import { lexer } from "./lexer";
import { observe, unobserve } from "./observer";
import { getQuarkInternal } from "./quark-internal";
import { Rule } from "./rule";
import type {
  LexedBlocks,
  MutationMap,
  QuarkOptions,
  Vars,
  QuarkListenerConfig,
} from "./types";
import { getQuarkHost, getQuarkMin, QuarkLogger, stringToHash } from "./utils";

declare global {
  interface Quark {
    sheets: Quark[];
    findRules: (selectorOrId: string | number) => Rule[];
  }
  interface Window {
    Quark?: {
      [key: string]: any;
      sheets?: any[];
    };
  }
}
if ((import.meta as any).env?.DEV) {
  // @ts-ignore TODO remove eventually
  // (window as any).Quark = {
  //   sheets: [],
  //   findRules: (selectorOrId: string | number) => {
  //     return (window as any).Quark.sheets.flatMap((q: any) =>
  //       q.rules.filter((r: any) => {
  //         const isNumber = typeof selectorOrId === "number";
  //         return isNumber
  //           ? r.id === selectorOrId
  //           : String(r.selector)
  //               .split(" ")
  //               .slice(-1)[0]
  //               .includes(String(selectorOrId));
  //       })
  //     );
  //   },
  // };
}

export const DEFAULT_OPTIONS = {
  observe: true,
  autoRegister: true,
};

let quarkIdTotal = 0;
export class Quark {
  id: number;
  rules: Rule[] = [];
  host: WeakRef<HTMLElement>;
  listenerConfig: QuarkListenerConfig;
  src: string;
  hash: string;
  options: QuarkOptions;
  isRegistered: boolean = false;
  observer: MutationObserver | null = null;
  provisionListeners: ((e: CustomEvent) => void)[] = [];
  ELEMENTS_TO_MATCH: MutationMap = new Map();
  allAttrs: string[] = [];
  // `isRunningRules` is for debouncing
  isRunningRules = false;
  runRules = () => {
    const mapToRun = new Map(this.ELEMENTS_TO_MATCH);
    this.ELEMENTS_TO_MATCH.clear();
    mapToRun.forEach((_, element) => {
      if (!element.isConnected) {
        mapToRun.delete(element);
      }
    });
    if (mapToRun.size) {
      this.run(mapToRun);
    }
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
    if (!this.isRunningRules) {
      this.isRunningRules = true;
      // todo: clean up - double setTimeout(0) ensures that a new quark run is triggered after the current paint is complete.
      setTimeout(() => {
        setTimeout(() => {
          this.runRules();
          this.isRunningRules = false;
        }, 0);
      }, 0);
    }
  };
  constructor({
    src,
    options = {},
  }: {
    src: string;
    modules?: { [key: string]: Vars };
    options?: QuarkOptions;
  }) {
    this.id = quarkIdTotal;
    quarkIdTotal++;
    const min = getQuarkMin(src);
    const hash = stringToHash(min);
    // TODO remove q-id hack when @scope is implemented
    const _src = `*:has(>[q-id="${hash}"]){${min}}`;
    this.src = _src;
    this.hash = hash;
    this.options = {
      ...DEFAULT_OPTIONS,
      ...options,
    };
    const lexed = lexer(this.src);
    for (let i = 0; i < lexed.length; i += 2) {
      new Rule({
        quarkInstance: this,
        selector: lexed[i] as string,
        block: lexed[i + 1] as LexedBlocks,
      });
    }
  }

  run(mutationMap: MutationMap, options: QuarkOptions = {}) {
    const runId = options?.runId || generateID();
    QuarkLogger.info({
      method: "run",
      sheetId: this.id,
      runId: runId,
      changes: new Map(
        [...mutationMap].map(([key, set]) => [key, [...set].join(",")])
      ),
    });
    this.rules?.forEach((rule) => {
      if (
        !options.properties ||
        options.properties.find((p) => p.parent === rule)
      ) {
        rule.run(mutationMap, {
          host: this.host.deref(),
          options: {
            runId,
            ...this.options,
            ...options,
          },
        });
      }
    });
  }

  runElement(scope: Element, attrs: string[], options: QuarkOptions = {}) {
    const mutationMap = new Map();
    mutationMap.set(scope, new Set(attrs));
    this.run(mutationMap, options);
  }

  runAll(options: QuarkOptions = {}) {
    this.runElement(this.host.deref(), ["RUN_ALL"], { ...options, isFirstRun: true });
  }

  register({
    sheetElement,
    modules,
  }: {
    sheetElement: HTMLElement;
    modules?: { [key: string]: Vars };
  }) {
    if (!this.isRegistered) {
      this.host = new WeakRef(getQuarkHost(sheetElement.parentElement));
      this.listenerConfig = [
        [
          this.host.deref(),
          "element-rendered-children",
          (e) =>
            this.queueRunRules({
              element: e.target as HTMLElement,
              attribute: "content",
            }),
        ],
        [
          this.host.deref(),
          "element-rendered-self",
          (e) =>
            this.queueRunRules({
              element: e.target as HTMLElement,
              attribute: "NEW_SELF",
            }),
        ],
        [
          // provision is the odd one, since current design allows app code to listen for provisions above its quark scope
          this.host.deref().getRootNode(),
          "nucleus-provision",
          (e) =>
            this.provisionListeners.forEach((cb) => {
              cb(e);
            }),
        ],
      ];
      sheetElement.setAttribute("q-id", this.hash);
      const elementInternal = getQuarkInternal(this.host.deref());
      elementInternal.addModules(this.hash, modules);
      window.Quark?.sheets.push(this);
      this.runAll();
      if (this.options.observe) {
        this.allAttrs = this.reduceAttrs();
        this.observer = observe(
          this.host.deref(),
          this.allAttrs,
          this.queueRunRules,
          this.listenerConfig
        );
      }
      this.isRegistered = true;
    } else {
      throw new Error("Quark: Quark sheet already registered");
    }
  }

  unregister() {
    // remove quark from ALL_QUARKS
    const qi = window.Quark?.sheets.findIndex((q) => q.hash === this.hash);
    if (qi > -1) {
      window.Quark?.sheets.splice(qi, 1);
    }
    unobserve(this.observer, this.listenerConfig);
    this.observer = null;
    this.provisionListeners = [];
    this.isRegistered = false;
  }

  watchForParentProvision(
    providerSelector: string,
    ruleSelector: string,
    cb: (el: HTMLElement, options: QuarkOptions) => void
  ) {
    this.provisionListeners.push((e: CustomEvent) => {
      const el = e.target as HTMLElement;
      /* 
        IMPORTANT: Child check (this.host.contains(el) || el.contains(this.host)) is necessary to prevent
        selecting just the first element in the DOM that matches the selector.
        Scenario:
        <provider-fetch>
          <ul q-loop>
            <li>
              <quark-sheet q-id="1">
                li {
                  $results: data("provider-fetch")
                }
              </quark-sheet>
            </li>
            <li>
              <quark-sheet q-id="2">
                li {
                    $results: data("provider-fetch")
                }
              </quark-sheet>
              This watchForParentProvision will match the first `li` if child check is not done.
            </li>
          </ul>
        </provider-fetch>
      */
      // check if element contains or directly matches child
      if (
        el.matches(providerSelector) &&
        // if provider element contains or is the host element,
        // then it will contain the child
        (el === this.host.deref() ||
          el.contains(this.host.deref()) ||
          // if provider element is a child of the host,
          // ensure it matches or contains the rule selector
          (this.host.deref().contains(el) &&
            (el.matches(ruleSelector) || el.querySelector(ruleSelector))))
      ) {
        cb(el, this.options);
      }
    });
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
