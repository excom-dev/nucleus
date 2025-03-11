export type * from "./types";
import { schedulePaint } from "./paint";
import { FIELD_RESOLVERS } from "./resolvers";
import type { QuarkHtmlElement, QuarkOptions } from "./types";

import { extractVarNames, parseExpression } from "./lexer";
import type Rule from "./rule";

const recursiveHasMustWatch = (property) => {
  return property?.referencedVars?.some((v) => {
    if (v.mustWatch) {
      return true;
    } else {
      return recursiveHasMustWatch(v);
    }
  });
};

export class Property {
  key: string;
  value: string;
  parsedValue: string[];
  referencedVars: Variable[];
  parent: Rule;
  mustWatch: boolean;
  // dependsOnWatcher: boolean;
  isResolvedAsync: boolean = false;
  constructor({ key, value, parent }) {
    this.key = key;
    this.value = value;
    this.parent = parent;
    this.parsedValue = parseExpression(value);
    this.referencedVars = extractVarNames(value).map((varName) =>
      recursivelyFindVarDef(parent, varName)
    );
    // cases:
    // 1. data("foo")
    // 2. $myAsyncVar
    // 3. data("foo") + $myAsyncVar
    this.mustWatch = this.value.includes(`data("`);
    this.isResolvedAsync = this.mustWatch;
    // this.dependsOnWatcher = recursiveHasMustWatch(this);
    // this.isAsync = this.mustWatch || this.dependsOnWatcher;
    if (this.mustWatch) {
      // sets variable here
      this.parent.quarkInstance.watchSubject(
        // temporary: if & is used, use the parent selector
        extractDataString(this.value) || this.parent.selector,
        (el, options) => {
          this.parent.quarkInstance.runAll(this.parent.quarkInstance.host, { ...options, properties: [this], resolved: true });
        }
      );
    }
    if (this.referencedVars.length) {
      this.referencedVars.forEach((varDef) => {
        varDef.subscribe(this);
        if (varDef.isResolvedAsync) {
          this.isResolvedAsync = true;
        }
      });
    }
  }
  // protected execOrQueue(cb) {
  //   if (!this.isAsync) {
  //     cb();
  //   } else {
  //     console.log("NOT READY!", this);
  // this.referencedVars.forEach((varDef) => {
  //   varDef.subscribe(() => {
  //     if (this.canBeSync()) {
  // cb();
  //     }
  //   });
  // });
  //   }
  // }
  // subclasses override this method
  run(_: QuarkHtmlElement, __: QuarkOptions): void {}
}

export class Variable extends Property {
  subscriptions: Array<Variable | Property | Listener> = [];
  // isResolved: boolean = false;
  subscribe(prop: Variable | Property | Listener) {
    this.subscriptions.push(prop);
  }
  // unsubscribe(cb) {
  //   this.subscriptions = this.subscriptions.filter((sub) => sub !== cb);
  // }
  run(element: QuarkHtmlElement, options: QuarkOptions) {
    if (options?.resolved || !this.isResolvedAsync) {
      const result = this.setVar(element, options);

      // check if self is a watcher variable that just resolved and if there are any subscriptions
      if (options.resolved && this.mustWatch && this.subscriptions.length > 0) {
        // variable resolved, set on element, re-run rule and all child rules, while filtering
        // only the properties that are subscribed to this variable
        this.parent.quarkInstance.runAll(element, {
          ...options,
          properties: this.subscriptions,
          // triggerAllChildRules: true,
        });
        // this.parent.quarkInstance.runAll(element, {
        //   ...options,
        //   properties: this.subscriptions,
        // });
      }
    }
  }
  setVar(element: QuarkHtmlElement, options: QuarkOptions) {
    // this is wrong because it tracks as singleton
    // if (!this.isResolved) {
    const varResult = FIELD_RESOLVERS.variable({
      element,
      key: this.key,
      value: this.value,
      options: {
        ...options,
        variables: {
          ...options?.variables,
          ...Object.assign(
            {},
            ...this.parent.variables.map(({ key, value }) => ({
              [key]: value,
            }))
          ),
        },
        rule: this.parent,
      },
      isNull: null,
      oldVal: null,
      newVal: this.value,
      plain: null,
      hash: this.parent.quarkInstance.hash,
    });
    // TODO do hash or deep equals here against element["__" + this.key]
    if (varResult !== undefined) {
      element["__" + this.key] = varResult;
      // this.isResolved = true;
      return varResult;
    }
    // }
  }
  // dependencyResolved(scope, options) {
    // if (this.allDependenciesResolved()) {
    // }
    // console.log("xyz", varDef.key, scope, options);
    // this.run(element);
  // }
}

export class Attribute extends Property {
  run(element: QuarkHtmlElement, options: QuarkOptions): void {
    if (options?.resolved || !this.isResolvedAsync) {
      schedulePaint(() => {
        FIELD_RESOLVERS[this.key === "content" ? "content" : "default"]?.({
          element,
          key: this.key,
          value: this.value,
          options: {
            ...options,
            variables: {
              ...options?.variables,
              ...Object.assign(
                {},
                ...this.parent.variables.map(({ key, value }) => ({
                  [key]: value,
                }))
              ),
            },
            rule: this.parent,
          },
          isNull: undefined,
          oldVal: undefined,
          newVal: undefined,
          plain: undefined,
          hash: this.parent.quarkInstance.hash,
        });
      });
    }
  }
}

export class Listener extends Property {
  run(element: QuarkHtmlElement, options: QuarkOptions): void {
    if (options?.resolved || !this.isResolvedAsync) {
      schedulePaint(() => {
        FIELD_RESOLVERS[this.key === "content" ? "content" : "default"]?.({
          element,
          key: this.key,
          value: this.value,
          options: {
            ...options,
            variables: {
              ...options?.variables,
              ...Object.assign(
                {},
                ...this.parent.variables.map(({ key, value }) => ({
                  [key]: value,
                }))
              ),
            },
            rule: this.parent,
          },
          isNull: undefined,
          oldVal: undefined,
          newVal: undefined,
          plain: undefined,
          hash: this.parent.quarkInstance.hash,
        });
      });
    }
  }
}

function recursivelyFindVarDef(rule, varName) {
  const varDef = rule.variables.find(({ key }) => key === varName);
  return varDef || recursivelyFindVarDef(rule.parent, varName);
}

// TODO remove
Variable.prototype.cbHack = function (el) {
  try {
    const result = el?.closest(this.parent.selector)["__" + this.key];
    trackLog(`Found: ${this.parent.selector} - var: ${this.key}`);
    return result;
  } catch (_) {
    trackLog(`Not found: ${this.parent.selector} - var: ${this.key}`);
  }
};

// TODO clean up everything below here when refactored
window.logMessages = {};
function trackLog(msg: string) {
  if (!window.logMessages[msg]) {
    window.logMessages[msg] = 1;
  } else {
    window.logMessages[msg]++;
  }
}

function extractDataString(str: string) {
  return Array.from(str.matchAll(new RegExp("(?:(data)\\((.*)\\))", "g")))?.[0]?.[2]?.slice(1, -1);
}
