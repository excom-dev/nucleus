export type * from "./types";
import { tc } from "../common";
import {
  buildSelectorLine,
  parseCssSelector,
  splitCssSelectorOnCommas,
  squeezeExceptStrings,
} from "./lexer";
import { schedulePaint } from "./paint";
import { FIELD_RESOLVERS } from "./resolvers";
import type { LexedBlocks, MutationMap, QuarkOptions } from "./types";
import type Quark from "./quark";
import { Variable, Attribute, Listener } from "./properties";

// setInterval(() => {
//   Object.entries(logMessages).forEach(([msg, count]) => {
//     console.log("QUARK: trackLog: " + msg, count);
//   })
// }, 3000)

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
    const childRulesToCreate = [];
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
          } else if (key.startsWith("on-")) {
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
      this.id = quarkInstance.ruleIdTotal;
      quarkInstance.ruleIdTotal++;
    }
    childRulesToCreate.forEach(
      (args) =>
        new Rule({
          quarkInstance: args[0],
          selector: args[1][0],
          block: args[1][1],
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
    if (this.id === 17) {
      console.log(
        "Quark: run: START:",
        options.runId,
        mapOfSetsToFlatEntries(mutationMap),
        [[this.selector]],
        [this.variables, this.attributes, this.listeners]
      );
    }
    mutationMap?.forEach((attrs, element) => {
      let ranSelector = false;
      let addedSelf = false;
      const mutateSelf = (attr?: string) => {
        this.numberOfRuns++;
        elementsToMutate.add(element);
        addedSelf = true;
        if (this.id === 17) {
          if (attr)
            console.log(
              "    Quark: run: ATTR:",
              [element],
              "- attr changed -",
              attr,
              "\n\n              " +
                options?.runId +
                " | #" +
                this.id +
                " | " +
                this.numberOfRuns
            );
          else
            console.log(
              "    Quark: run: SELF:",
              [host],
              "- self added children -",
              "\n\n              " +
                options?.runId +
                " | #" +
                this.id +
                " | " +
                this.numberOfRuns
            );
        }
      };
      const queueNewChildrenMutation = (attr?: string) => {
        newAncestors.push(element);
        ranSelector = true;
        // debug
        if (this.id === 17) {
          console.log(
            `    Quark: run: ${attr || "TREE:"}`,
            [element],
            `- queue new children selector -`,
            "\n\n              " +
              options?.runId +
              " | #" +
              this.id +
              " | " +
              this.numberOfRuns
          );
        }
      };
      const queuePathChildrenMutation = (pathIndex?: number, attr?: string) => {
        if (pathAncestors[pathIndex]) {
          pathAncestors[pathIndex].push(element);
        } else {
          pathAncestors[pathIndex] = [element];
        }
        ranSelector = true;
        // debug
        if (this.id === 17) {
          console.log(
            "    Quark: run: PATH:",
            [element],
            `- ${"path changed from attr"} -`,
            attr,
            "\n\n              " +
              options?.runId +
              " | #" +
              this.id +
              " | " +
              this.numberOfRuns
          );
        }
      };
      if (!ranSelector || !addedSelf) {
        [...attrs]
          .sort((a, b) => {
            // sort RUN_ALL first, then childList, then everything else
            if (a === "RUN_ALL") return -1;
            if (b === "RUN_ALL") return 1;
            if (a === "NEW_SELF") return -1;
            if (b === "NEW_SELF") return 1;
            if (a === "NEW_CHILDREN") return -1;
            if (b === "NEW_CHILDREN") return 1;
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
                mutateSelf(attr);
              }
              queueNewChildrenMutation(attr);
            } else if (attr === "NEW_SELF") {
              if (element.matches(this.selector)) {
                // if self added children
                if (!addedSelf) {
                  // if self added children
                  mutateSelf(attr);
                }
                if (!ranSelector) {
                  queueNewChildrenMutation(attr);
                }
              }
            } else if (attr === "NEW_CHILDREN") {
              if (!ranSelector && host.contains(element)) {
                // if matching children were added
                queueNewChildrenMutation(attr);
              }
            } else if (attr === "DATA") {
              const matchesSelf = element.matches(this.selector);
              if (!addedSelf && matchesSelf) {
                // if data provisioning happened on the matching element(s)
                // run the properties (which includes the variable/attribute that depends on the data)
                mutateSelf(attr);
              }
              if (!ranSelector && !matchesSelf) {
                // if data provisioning happened on a parent of the matching element(s)
                // select all matching children and run the properties
                queueNewChildrenMutation(attr);
              }
            } else {
              const isAttribute = !["VARIABLE"].includes(attr);
              if (
                !addedSelf &&
                element.matches(this.selector) &&
                (isAttribute ? finalSelector.includes(attr) : true)
              ) {
                // check if attr-changed-element directly matches the selector. also captures host changes
                // do not run rule if changed attr is not in finalSelector... this is a perf optimization that may be too aggressive, TBD
                mutateSelf(attr);
              } else if (!ranSelector) {
                const pathIndex = this.elementIsInPath(
                  element,
                  isAttribute ? attr : "*"
                );
                if (pathIndex >= 0) {
                  // if any attr-changed-element is in selector path
                  // do not run rule if changed attr is not in path... this is a perf optimization that may be too aggressive, TBD
                  queuePathChildrenMutation(pathIndex, attr);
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
        matchedEls.forEach((el) => elementsToMutate.add(el as HTMLElement));
        if (this.id === 17) {
          console.log(
            "    Quark: run: SELECTOR:",
            [ancestor],
            [...matchedEls],
            "\n\n              " +
              options?.runId +
              " | #" +
              this.id +
              " | " +
              this.numberOfRuns
          );
        }
        this.numberOfRuns++;
      }
    });
    // execute mutations
    elementsToMutate.forEach((element) => {
      this.runProps(element, options);
    });
    if (this.id === 17) {
      console.log(
        "Quark: run: END:",
        options.runId,
        Array.from(elementsToMutate),
        elementsToMutate.size
      );
    }
  }
  // * is wildcard. Bypasses attribute check. Only checks element.
  elementIsInPath(element: HTMLElement, attr: string): number {
    // iterate over this.paths
    // console.log("Quark: Lexer: elementIsInPath", this.selector, element);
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
          // console.log("Quark: Lexer: elementIsInPath", true);
          return pathIndex;
        }
      }
    }
    return -1;
  }
  runProps(element: HTMLElement, options: QuarkOptions) {
    const fp = options.propertiesToRun;
    const isFirstRun = !Object.keys(element?._q_?.instances || {}).length;
    this.variables.forEach((v) => {
      if (!fp || fp.includes(v)) {
        v.run(element, options, { isFirstRun });
      }
    });
    this.listeners.forEach((l) => {
      if (!fp || fp.includes(l)) {
        l.run(element, options, { isFirstRun });
      }
    });
    this.attributes.forEach((a) => {
      if (!fp || fp.includes(a)) {
        a.run(element, options, { isFirstRun });
      }
    });
  }
  filterPropertiesToRun(options: QuarkOptions) {
    const allProps = [...this.variables, ...this.attributes, ...this.listeners];
    return !options.properties
      ? allProps
      : allProps.filter((prop) => {
          return options.properties.includes(prop);
        });
  }
}

function mapOfSetsToFlatEntries(
  map: Map<HTMLElement, Set<string>>
): Array<HTMLElement | string> {
  return Array.from(map)
    .map(([element, attrs]) => {
      return [element, Array.from(attrs).map((attr) => `[${attr}]`)];
    })
    .flat(2);
}
