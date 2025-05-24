export type * from "./types";
import { schedulePaint } from "./paint";
import { resolveField } from "./resolvers";
import type { QuarkOptions, PropertyOptions } from "./types";
import { QuarkElement, TQuarkElement } from "./quark-element";

import { extractVarNames, parseExpression } from "./lexer";
import type Rule from "./rule";

export class Property {
  key: string;
  value: string;
  parsedValue: string[];
  referencedVars: Variable[];
  parent: Rule;
  mustWatch: boolean;
  dependsOnAsync: boolean = false;
  constructor({ key, value, parent }) {
    this.key = key;
    this.value = value;
    this.parent = parent;
    this.parsedValue = parseExpression(value);
    this.referencedVars = [
      ...new Set(
        extractVarNames(value).map((varName) =>
          recursivelyFindVarDef(parent, varName)
        )
      ),
    ];
    // cases:
    // 1. data("foo")
    // 2. $myAsyncVar
    // 3. data("foo") + $myAsyncVar
    this.mustWatch = this.value.includes(`data(`);
    // this.isAsync = this.mustWatch || this.dependsOnWatcher;
    if (this.mustWatch) {
      // sets variable here
      this.parent.quarkInstance.watchForParentProvision(
        // temporary: if & is used, use the parent selector
        extractDataString(this.value) || this.parent.selector,
        this.parent.selector,
        (el, options) => {
          console.log("Quark: provision watcher found", this, el, options);
          this.parent.quarkInstance.runElement(el, ["DATA"], {
            ...options,
            properties: [this as unknown as Variable | Attribute | Listener],
            isAsyncRun: true,
          });
        }
      );
    }
    if (this.referencedVars.length) {
      this.referencedVars.forEach((varDef) => {
        if (varDef?.mustWatch || varDef?.dependsOnAsync) {
          varDef.subscribe(this as unknown as Variable | Attribute | Listener);
          this.dependsOnAsync = true;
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
  run(element: HTMLElement, options: QuarkOptions): void {
    const isResolvedAsync = this.dependsOnAsync || this.mustWatch;
    const propertyIsNew = !QuarkElement.propertyHasBeenSet(
      element,
      this.parent.quarkInstance.hash,
      this instanceof Variable
        ? "variable"
        : this instanceof Attribute
        ? "attribute"
        : "listener",
      this.key,
      this.value
    );
    const shouldRun =
      propertyIsNew ||
      (options.isAsyncRun ? isResolvedAsync : !isResolvedAsync);
    if (shouldRun) {
      this._run(element, options);
    }
  }
  _run(_: HTMLElement, __: QuarkOptions, ___: PropertyOptions = {}): void {}
}

export class Variable extends Property {
  subscriptions: Array<Variable | Attribute | Listener> = [];
  // isResolved: boolean = false;
  subscribe(prop: Variable | Attribute | Listener) {
    this.subscriptions.push(prop);
  }
  // unsubscribe(cb) {
  //   this.subscriptions = this.subscriptions.filter((sub) => sub !== cb);
  // }
  _run(
    element: TQuarkElement,
    options: QuarkOptions,
    propOpts: PropertyOptions = {}
  ) {
    const result = this.setVar(element, options);

    // check if self is a watcher variable that just resolved and if there are any subscriptions

    // Problems?
    //
    // problems below:
    // mustwatch is only for src variable. not second level. bad check here
    // should isAsyncRun be passed to all subscribers? because it is...
    // Do not trigger subscribers if it's a first run on an element, because all subscribing vars will be run sync.
    if (
      result !== null &&
      this.subscriptions.length > 0 &&
      !propOpts?.isFirstRun
    ) {
      // variable isAsyncRun, set on element, re-run rule and all child rules, while filtering
      // only the properties that are subscribed to this variable
      this.parent.quarkInstance.runElement(element, ["VARIABLE"], {
        ...options,
        properties: this.subscriptions,
        isAsyncRun: true,
        // triggerAllChildRules: true,
      });
    }
  }
  setVar(element: TQuarkElement, options: QuarkOptions) {
    // this is wrong because it tracks as singleton
    const varResult = resolveField({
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
      newVal: this.value,
      plain: null,
      hash: this.parent.quarkInstance.hash,
    });
    return QuarkElement.setVar(
      element,
      this.parent.quarkInstance.hash,
      this.key,
      varResult
    );
  }
  // dependencyResolved(scope, options) {
  // if (this.allDependenciesResolved()) {
  // }
  // console.log("xyz", varDef.key, scope, options);
  // this.run(element);
  // }
}

export class Attribute extends Property {
  _run(element: TQuarkElement, options: QuarkOptions): void {
    schedulePaint(() => {
      resolveField({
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
        newVal: undefined,
        plain: undefined,
        hash: this.parent.quarkInstance.hash,
      });
    });
  }
}

export class Listener extends Property {
  _run(element: TQuarkElement, options: QuarkOptions): void {
    schedulePaint(() => {
      resolveField({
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
        newVal: undefined,
        plain: undefined,
        hash: this.parent.quarkInstance.hash,
      });
    });
  }
}

function recursivelyFindVarDef(rule, varName) {
  const varDef = rule.variables.find(({ key }) => key === varName);
  return varDef || recursivelyFindVarDef(rule.parent, varName);
}

// TODO remove
Variable.prototype.cbHack = function (el) {
  try {
    const result = QuarkElement.getVar(
      el?.closest(this.parent.selector),
      this.parent.quarkInstance.hash,
      this.key
    );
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
  return Array.from(
    str.matchAll(new RegExp("(?:(data)\\((.*)\\))", "g"))
  )?.[0]?.[2]?.slice(1, -1);
}
