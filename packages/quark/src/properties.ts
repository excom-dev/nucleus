export type * from "./types";
import { extractVarNames, parseExpression } from "./lexer";
import { getQuarkInternal, TQuarkElement } from "./quark-internal";
import { resolveField } from "./resolvers";
import type { Rule } from "./rule";
import type { LexedBlocks } from "./types";
import type { QuarkOptions } from "./types";
import { QuarkLogger } from "./utils";

export class Property {
  key: string;
  value: string;
  parsedValue: LexedBlocks;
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
    // 2. data("foo") + $myAsyncVar
    this.mustWatch = this.value.includes(`data(`);
    if (this.mustWatch) {
      // sets variable here
      this.parent.quarkInstance.watchForParentProvision(
        // temporary: if & is used, use the parent selector
        extractDataString(this.value) || this.parent.selector,
        this.parent.selector,
        (el, options) => {
          QuarkLogger.info({
            method: "provision",
            runId: options.runId,
            sheetId: this.parent.quarkInstance.id,
            ruleId: this.parent.id,
            element: [[el]],
            options,
          });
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

  run(element: HTMLElement, options: QuarkOptions): void {
    const elementInternal = getQuarkInternal(element);
    const isResolvedAsync = this.dependsOnAsync || this.mustWatch;
    const propertyIsNew = !elementInternal.propertyHasBeenSet(
      this.parent.quarkInstance.hash,
      this.parent.id,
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
  _run(_: HTMLElement, __: QuarkOptions, ___: QuarkOptions = {}): void {}
}

export class Variable extends Property {
  subscriptions: Array<Variable | Attribute | Listener> = [];
  subscribe(prop: Variable | Attribute | Listener) {
    this.subscriptions.push(prop);
  }
  // unsubscribe(cb) {
  //   this.subscriptions = this.subscriptions.filter((sub) => sub !== cb);
  // }
  _run(element: TQuarkElement, options: QuarkOptions) {
    const result = this.setVar(element, options);
    this.notifySubscribers(element, result, options);
  }
  notifySubscribers(element: HTMLElement, result: any, options: QuarkOptions) {
    // check if self is an async variable that just resolved and if there are any subscriptions
    // do not kick off full async run if this is the first run on an element and data exists
    if (
      result !== null &&
      this.subscriptions.length > 0 &&
      !options.isFirstRun
    ) {
      // should isAsyncRun be passed to all subscribers? because it is...
      // Does not trigger subscribers if it's a first run on an element, because result will always be
      // null on first run, because the variable is not set yet
      this.parent.quarkInstance.runElement(element, [this.key], {
        ...options,
        // only the properties that are subscribed to this variable
        properties: this.subscriptions,
        isAsyncRun: true,
      });
    }
  }
  setVar(element: TQuarkElement, options: QuarkOptions) {
    const elementInternal = getQuarkInternal(element);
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
      hash: this.parent.quarkInstance.hash,
    });
    return elementInternal.setVar(
      this.parent.quarkInstance.hash,
      this.key,
      varResult
    );
  }
}

export class Attribute extends Property {
  _run(element: TQuarkElement, options: QuarkOptions): void {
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
      hash: this.parent.quarkInstance.hash,
    });
  }
}

export class Listener extends Property {
  _run(element: TQuarkElement, options: QuarkOptions): void {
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
      hash: this.parent.quarkInstance.hash,
    });
  }
}

function recursivelyFindVarDef(rule, varName) {
  const varDef = rule.variables.find(({ key }) => key === varName);
  if (!varDef && !rule.parent) {
    console.error(`Quark: Could not find variable ${varName}`);
    return undefined;
  }
  return varDef || recursivelyFindVarDef(rule.parent, varName);
}

// TODO remove
// @ts-ignore
Variable.prototype.cbHack = function (el) {
  try {
    const parentInternal = getQuarkInternal(el?.closest(this.parent.selector));
    const result = parentInternal.getVar(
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
// @ts-ignore
window.logMessages = {};
function trackLog(msg: string) {
  // @ts-ignore
  if (!window.logMessages[msg]) {
    // @ts-ignore
    window.logMessages[msg] = 1;
  } else {
    // @ts-ignore
    window.logMessages[msg]++;
  }
}

function extractDataString(str: string) {
  return Array.from(
    str.matchAll(new RegExp("(?:(data)\\((.*)\\))", "g"))
  )?.[0]?.[2]?.slice(1, -1);
}
