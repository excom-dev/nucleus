export type * from "./types";
import { debounce } from "throttle-debounce";
import { lexer } from "./lexer";
import { observe, unobserve } from "./observer";
import Rule from "./rule";
import type { LexedBlocks, MutationMap, QuarkOptions, Vars } from "./types";
import { getQuarkHost, getQuarkMin, stringToHash } from "./utils";
import { QuarkElement } from "./quark-element";

export const ALL_QUARKS: Quark[] = [];
window.ALL_QUARKS = ALL_QUARKS;
window.FIND_RULES = (selector: string) => {
  return ALL_QUARKS.flatMap((q) =>
    q.rules.filter((r) =>
      r.selector.split(" ")?.slice(-1)?.[0]?.includes(selector)
    )
  );
};

export const DEFAULT_OPTIONS = {
  observe: true,
  autoRegister: true,
};

const EVENT_TO_TRIGGER_MAP = {
  "quark-render": "childList",
  "quark-render-self": "NEW_SELF",
  "quark-provision": "DATA",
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
  provisionListeners: ((e: CustomEvent) => void)[] = [];
  ELEMENTS_TO_MATCH: MutationMap = new Map();
  allAttrs: string[] = [];
  runRules = debounce(20, () => {
    this.run(this.ELEMENTS_TO_MATCH);
    this.ELEMENTS_TO_MATCH.clear();
  });
  recognizedEventsHandler = (e: CustomEvent) => {
    const triggerName = EVENT_TO_TRIGGER_MAP[e.type];
    if (triggerName) {
      this.queueRunRules({
        element: e.target as HTMLElement,
        attribute: triggerName,
      });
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
    this.runRules();
  };
  constructor({
    sheetElement,
    src,
    modules,
    options = {},
  }: {
    sheetElement: HTMLElement;
    src: string;
    modules?: { [key: string]: Vars };
    options?: QuarkOptions;
  }) {
    this.id = quarkIdTotal;
    quarkIdTotal++;
    this.host = getQuarkHost(sheetElement.parentElement);
    const min = getQuarkMin(src);
    const hash = stringToHash(min);
    // TODO remove q-id hack when @scope is implemented
    const _src = `*:has(>[q-id="${hash}"]){${min}}`;
    sheetElement.setAttribute("q-id", hash);
    this.src = _src;
    this.hash = hash;
    QuarkElement.addModules(this.host, this.hash, modules);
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

    if (this.options.autoRegister) {
      this.register();
    }
  }

  run(mutationMap: MutationMap, options: QuarkOptions = {}) {
    this.rules?.forEach((rule) => {
      if (
        !options.properties ||
        options.properties.find((p) => p.parent === rule)
      ) {
        rule.run(mutationMap, {
          host: this.host,
          options: {
            runId: generateID(),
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
    this.runElement(this.host, ["RUN_ALL"], options);
  }

  register() {
    if (!this.isRegistered) {
      ALL_QUARKS.push(this);
      this.runAll();
      if (this.options.observe) {
        this.allAttrs = this.reduceAttrs();
        this.observer = observe(
          this.host,
          this.allAttrs,
          this.queueRunRules,
          this.recognizedEventsHandler
        );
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
    unobserve(this.host, this.observer, this.recognizedEventsHandler);
    this.observer = null;
    const root = this.host.getRootNode();
    this.provisionListeners.forEach((cb) => {
      root.removeEventListener("quark-provision", cb);
    });
    this.provisionListeners = [];
    this.isRegistered = false;
  }

  watchForParentProvision(
    providerSelector: string,
    ruleSelector: string,
    cb: (el: HTMLElement, options: QuarkOptions) => void
  ) {
    const callback = (e: CustomEvent) => {
      const el = e.target as HTMLElement;
      /* 
        IMPORTANT: this only works because the quark-sheet sets a unique q-id attribute, which forces this
        selector to look in the right scope. If q-id is removed in the future in favor of @scope, then
        this check will also need to check if this.host.contains(el) || el.contains(this.host)
        Scenario to test:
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
              This watchForParentProvision will match the first `li` if q-id does not exist.
            </li>
          </ul>
        </provider-fetch>
      */
      // check if element contains or directly matches child
      if (
        el.matches(providerSelector) &&
        // if provider element contains or is the host element,
        // then it will contain the child
        (el === this.host ||
          el.contains(this.host) ||
          // if provider element is a child of the host,
          // ensure it matches or contains the rule selector
          (this.host.contains(el) &&
            (el.matches(ruleSelector) || el.querySelector(ruleSelector))))
      ) {
        cb(el, this.options);
      }
    };
    this.host.getRootNode().addEventListener("quark-provision", callback);
    this.provisionListeners.push(callback);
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
