export type * from "./types";
import { tc } from "../../../nucleus/src/common";
import {
  buildSelectorLine,
  parseCssSelector,
  splitCssSelectorOnCommas,
  squeezeExceptStrings,
} from "./lexer";
import { Attribute, Listener, Variable } from "./properties";
import type Quark from "./quark";
import type { LexedBlocks, MutationMap, QuarkOptions } from "./types";
import { QuarkLogger } from "./utils";

let quarkRuleIdCounter = 0;

export default class Rule {
  // for debugging
  id: number;
  numberOfRuns: number = 0;
  // for runtime
  selector: string;
  path: string[];
  attrs: Set<string>;
  attributes: Attribute[] = [];
  variables: Variable[] = [];
  listeners: Listener[] = [];
  parent?: Rule;
  quarkInstance: Quark;
  constructor({
    quarkInstance,
    selector,
    block,
    parent,
    parentSelector,
  }: {
    quarkInstance: Quark;
    selector: string;
    block: LexedBlocks;
    parent?: Rule;
    parentSelector?: string;
  }) {
    const _selector = selector.trim();
    const endSelectorLines = splitCssSelectorOnCommas(_selector);
    this.selector = buildSelectorLine(endSelectorLines[0], parentSelector);
    endSelectorLines.slice(1).forEach((sel) => {
      new Rule({ quarkInstance, selector: sel, block, parent, parentSelector });
    });
    const selectorResult = parseCssSelector(this.selector);
    this.path = selectorResult.path;
    this.attrs = selectorResult.attrs;
    this.parent = parent;
    this.quarkInstance = quarkInstance;
    const childRulesToCreate: [Quark, LexedBlocks][] = [];
    for (let i = 0; i < block.length; i++) {
      // if it starts with a dollar sign, it's a variable
      const line = block[i];
      if (typeof line === "string") {
        const nextLine = block[i + 1];
        if (Array.isArray(nextLine)) {
          childRulesToCreate.push([quarkInstance, [line as string, nextLine]]);
          i++;
        } else if (line.includes(":")) {
          const colonIndex = line.indexOf(":");
          const _key = line.substring(0, colonIndex);
          const _value = line.substring(colonIndex + 1);
          const key = _key.trim();
          const value = squeezeExceptStrings(_value);
          if (key.startsWith("$")) {
            this.variables.push(
              new Variable({
                key,
                value,
                parent: this,
              })
            );
          } else if (key.startsWith("on-") || key.startsWith("off-")) {
            this.listeners.push(
              new Listener({
                key,
                value,
                parent: this,
              })
            );
          } else {
            this.attributes.push(new Attribute({ key, value, parent: this }));
          }
        }
      }
    }

    // if there are no attributes or variables, do not pass reference to self anywhere
    // so garbage collection can clean this instance up
    const hasProperties =
      this.attributes.length > 0 ||
      this.variables.length > 0 ||
      this.listeners.length > 0;
    if (hasProperties) {
      quarkInstance.rules.push(this);
      this.id = quarkRuleIdCounter;
      quarkRuleIdCounter++;
    }
    childRulesToCreate.forEach(
      (args) =>
        new Rule({
          quarkInstance: args[0],
          selector: args[1][0] as string,
          block: args[1][1] as LexedBlocks,
          parent: hasProperties ? this : parent,
          parentSelector: this.selector,
        })
    );
  }
  run(
    mutationMap: MutationMap,
    {
      host,
      options,
    }: {
      host: HTMLElement;
      options: QuarkOptions;
    }
  ) {
    const propertiesToRun = this.filterPropertiesToRun(options);
    if (propertiesToRun.length > 0) {
      this._run(mutationMap, {
        host,
        options: { ...options, propertiesToRun },
      });
    }
  }
  _run(
    mutationMap: MutationMap,
    {
      host,
      options,
    }: {
      host: HTMLElement;
      options: QuarkOptions;
    }
  ) {
    const elementsToMutate = new Set<HTMLElement>();
    const finalSelector = this.path.slice(-1)[0];
    const pathAncestors: Array<HTMLElement[] | undefined> = [];
    const newAncestors: Array<HTMLElement> = [];
    mutationMap?.forEach((attrs, element) => {
      let ranSelector = false;
      let addedSelf = false;
      const mutateSelf = () => {
        this.numberOfRuns++;
        elementsToMutate.add(element);
        addedSelf = true;
      };
      const queueNewChildrenMutation = () => {
        newAncestors.push(element);
        ranSelector = true;
      };
      const queuePathChildrenMutation = (pathIndex: number) => {
        if (pathAncestors[pathIndex]) {
          pathAncestors[pathIndex].push(element);
        } else {
          pathAncestors[pathIndex] = [element];
        }
        ranSelector = true;
      };
      if (!ranSelector || !addedSelf) {
        [...attrs]
          .sort((a, b) => {
            // sort RUN_ALL first, then childList, then everything else
            if (a === "RUN_ALL") return -1;
            if (b === "RUN_ALL") return 1;
            if (a === "NEW_SELF") return -1;
            if (b === "NEW_SELF") return 1;
            if (a === "content") return -1;
            if (b === "content") return 1;
            return 0;
          })
          // .find will short-circuit the loop once it finds all possible matches
          .find((attr) => {
            if (attr === "RUN_ALL") {
              if (
                !addedSelf &&
                element === host &&
                element.matches(this.selector)
              ) {
                // on init, if host matches selector
                mutateSelf();
              }
              queueNewChildrenMutation();
            } else if (attr === "NEW_SELF") {
              if (element.matches(this.selector)) {
                // if self added children
                if (!addedSelf) {
                  // if self added children
                  mutateSelf();
                }
              }
              if (!ranSelector && host.contains(element)) {
                queueNewChildrenMutation();
              }
            } else if (attr === "content") {
              if (!ranSelector && host.contains(element)) {
                // if matching children were added
                queueNewChildrenMutation();
              }
            } else if (attr === "DATA") {
              const matchesSelf = element.matches(this.selector);
              if (!addedSelf && matchesSelf) {
                // if data provisioning happened on the matching element(s)
                // run the properties (which includes the variable/attribute that depends on the data)
                mutateSelf();
              }
              if (!ranSelector && !matchesSelf) {
                // if data provisioning happened on a parent of the matching element(s)
                // select all matching children and run the properties
                queueNewChildrenMutation();
              }
            } else {
              const isAttribute = !attr.startsWith("$");
              if (
                !addedSelf &&
                element.matches(this.selector) &&
                (isAttribute ? finalSelector.includes(attr) : true)
              ) {
                // check if attr-changed-element directly matches the selector. also captures host changes
                // do not run rule if changed attr is not in finalSelector... this is a perf optimization that may be too aggressive, TBD
                mutateSelf();
              } else if (!ranSelector) {
                const pathIndex = this.elementIsInPath(
                  element,
                  isAttribute ? attr : "*"
                );
                if (pathIndex >= 0) {
                  // if any attr-changed-element is in selector path
                  // do not run rule if changed attr is not in path... this is a perf optimization that may be too aggressive, TBD
                  queuePathChildrenMutation(pathIndex);
                }
              }
            }
            return ranSelector && addedSelf;
          });
      }
    });
    const _pathAncestors =
      pathAncestors.find((elements) => {
        if (elements?.length) {
          // to break out of the loop
          return elements;
        }
      }) || [];
    // find the most distant ancestors
    [..._pathAncestors, ...newAncestors].forEach((ancestor, _, arr) => {
      const ancestorHasAncestor =
        arr.length !== 1 &&
        arr.find((el) => el !== ancestor && el.contains(ancestor));
      if (!ancestorHasAncestor) {
        const matchedEls = ancestor?.querySelectorAll(this.selector);
        matchedEls.forEach((el) => {
          elementsToMutate.add(el as HTMLElement);
        });
        this.numberOfRuns++;
      }
    });
    // execute mutations
    if (elementsToMutate.size > 0) {
      QuarkLogger.info({
        method: "foundElements",
        runId: options.runId,
        sheetId: this.quarkInstance.id,
        ruleId: this.id,
        elements: [[Array.from(elementsToMutate)]],
        options,
      });
    }
    elementsToMutate.forEach((element) => {
      this.runProps(mutationMap, element, options);
    });
  }
  // * is wildcard. Bypasses attribute check. Only checks element.
  elementIsInPath(element: HTMLElement, attr: string): number {
    // iterate over this.paths
    let path = this.path?.slice(0, -1);
    if (path.length) {
      // TODO: backwards or forwards loop more efficient in most cases?
      for (let pathIndex = path.length - 1; pathIndex >= 0; pathIndex--) {
        const lastSelector = path[pathIndex];
        let _path = path.slice(0, pathIndex).join(" ") + " " + lastSelector;
        // try/catch needed for stuff like ["div", ">"], which will error
        if (
          tc(() => element.matches(_path)) &&
          (attr === "*" || lastSelector.includes(attr))
        ) {
          return pathIndex;
        }
      }
    }
    return -1;
  }
  runProps(
    mutationMap: MutationMap,
    element: HTMLElement,
    options: QuarkOptions
  ) {
    const { propertiesToRun } = options;
    const mutatedProperties = Array.from(
      mutationMap.get(element as HTMLElement) || []
    );

    const shouldRunProperty = (property: Variable | Attribute | Listener) =>
      (!propertiesToRun || propertiesToRun.includes(property)) &&
      // this second check ensures that we avoid running a given property if that property is what triggered the change to begin with
      !mutatedProperties.includes(property.key);

    this.variables.forEach((v) => {
      if (shouldRunProperty(v)) {
        v.run(element, options);
      }
    });
    this.listeners.forEach((l) => {
      if (shouldRunProperty(l)) {
        l.run(element, options);
      }
    });
    this.attributes.forEach((a) => {
      if (shouldRunProperty(a)) {
        a.run(element, options);
      }
    });
  }
  filterPropertiesToRun(options: QuarkOptions) {
    const allProps = [...this.variables, ...this.attributes, ...this.listeners];
    return !options.properties
      ? allProps
      : allProps.filter((prop) => {
          return options.properties?.includes(prop);
        });
  }
}
