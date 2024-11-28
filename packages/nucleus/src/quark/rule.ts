export type * from "./types";
import { tc } from "../common";
import {
  buildSelectorLines,
  parseCssSelector,
  parseExpression,
  splitCssSelectorOnCommas,
  squeezeExceptStrings,
} from "./lexer";
import { schedulePaint } from "./paint";
import { FIELD_RESOLVERS } from "./resolvers";
import type {
  LexedBlocks,
  MutationMap,
  QuarkHtmlElement,
  QuarkOptions,
} from "./types";
import type Quark from "./quark";

export default class Rule {
  // for debugging
  id: number;
  numberOfRuns: number = 0;
  // for runtime
  selector: string;
  path: string[];
  attrs: Set<string>;
  properties: Record<string, string> = {};
  variables: Record<string, string> = {};
  _properties: Record<string, string> = {};
  _variables: Record<string, string[]> = {};
  variableDefinitions: Record<string, any> = {};
  parent?: Rule;
  constructor(
    quarkInstance: Quark,
    [_selector, block]: LexedBlocks,
    parent?: Rule,
    parentSelector?: string
  ) {
    const selector = (_selector as string).trim();
    const selectorLines = buildSelectorLines(
      splitCssSelectorOnCommas(selector),
      parentSelector
    );
    this.selector = selectorLines[0];
    selectorLines.slice(1).forEach((selector) => {
      new Rule(quarkInstance, [selector, block], parent, parentSelector);
    });
    const selectorResult = parseCssSelector(this.selector);
    this.path = selectorResult.path;
    this.attrs = selectorResult.attrs;
    this.parent = parent;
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
          this[key.startsWith("$") ? "variables" : "properties"][key] = value;
          this[key.startsWith("$") ? "_variables" : "_properties"][key] =
            parseExpression(value);
        }
      }
    }

    // if there are no properties or variables, do not pass reference to self anywhere
    // so garbage collection can clean this instance up
    const hasPropertiesOrVariables =
      Object.keys(this.properties).length > 0 ||
      Object.keys(this.variables).length > 0;
    if (hasPropertiesOrVariables) {
      quarkInstance.rules.push(this);
      this.id = quarkInstance.ruleIdTotal;
      quarkInstance.ruleIdTotal++;
    }
    childRulesToCreate.forEach(
      (args) =>
        new Rule(
          args[0],
          args[1],
          hasPropertiesOrVariables ? this : parent,
          this.selector
        )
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
    const elementsToMutate = new Set<HTMLElement>();
    const finalSelector = this.path.slice(-1)[0];
    const pathAncestors: Array<HTMLElement[] | undefined> = [];
    const newAncestors: Array<HTMLElement> = [];
    if (this.id === 11) {
      console.log(
        "Quark: run: START:",
        options.runId,
        mapOfSetsToFlatEntries(mutationMap)
      );
    }
    mutationMap?.forEach((attrs, element) => {
      let ranSelector = false;
      let addedSelf = false;
      const mutateSelf = (attr?: string) => {
        this.numberOfRuns++;
        elementsToMutate.add(element);
        addedSelf = true;
        if (this.id === 11) {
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
                this.numberOfRuns +
                " |     " +
                this.selector,
              [this.variables, this.properties]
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
                this.numberOfRuns +
                " |     " +
                this.selector,
              [this.variables, this.properties]
            );
        }
      };
      const queueNewChildrenMutation = (attr?: string) => {
        this.numberOfRuns++;
        newAncestors.push(element);
        ranSelector = true;
        // debug
        if (this.id === 11) {
          console.log(
            `    Quark: run: ${attr || "TREE:"}`,
            [element],
            `- queue new children selector -`,
            "\n\n              " +
              options?.runId +
              " | #" +
              this.id +
              " | " +
              this.numberOfRuns +
              " |     " +
              this.selector,
            [this.variables, this.properties]
          );
        }
      };
      const queuePathChildrenMutation = (pathIndex?: number, attr?: string) => {
        this.numberOfRuns++;
        if (pathAncestors[pathIndex]) {
          pathAncestors[pathIndex].push(element);
        } else {
          pathAncestors[pathIndex] = [element];
        }
        ranSelector = true;
        // debug
        if (this.id === 11) {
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
              this.numberOfRuns +
              " |     " +
              this.selector,
            [this.variables, this.properties]
          );
        }
      };
      if (!ranSelector || !addedSelf) {
        [...attrs]
          .sort((a, b) => {
            // sort RUN_ALL first, then childList, then everything else
            if (a === "RUN_ALL") return -1;
            if (b === "RUN_ALL") return 1;
            if (a === "childList") return -1;
            if (b === "childList") return 1;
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
              queueNewChildrenMutation(attr);
            } else if (
              attr === "childList" &&
              !ranSelector &&
              host.contains(element)
            ) {
              // if matching children were added
              queueNewChildrenMutation();
            } else {
              if (
                !addedSelf &&
                element.matches(this.selector) &&
                finalSelector.includes(attr)
              ) {
                // check if attr-changed-element directly matches the selector. also captures host changes
                // do not run rule if changed attr is not in finalSelector... this is a perf optimization that may be too aggressive, TBD
                mutateSelf(attr);
              } else if (!ranSelector) {
                const pathIndex = this.elementIsInPath(element, attr);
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
      const ancestorHasAncestor = arr.find(
        (el) => el !== ancestor && el.contains(ancestor)
      );
      if (!ancestorHasAncestor) {
        const matchedEls = ancestor?.querySelectorAll(this.selector);
        matchedEls.forEach((el) => elementsToMutate.add(el as HTMLElement));
        if (this.id === 11) {
          console.log(
            "    Quark: run: SELECTOR:",
            [ancestor],
            [...matchedEls],
            "\n\n              " +
              options?.runId +
              " | #" +
              this.id +
              " | " +
              this.numberOfRuns +
              " |     " +
              this.selector,
            [this.variables, this.properties]
          );
        }
      }
    });
    // execute mutations
    elementsToMutate.forEach((element) => {
      this.mutateElement({ element, options });
    });
    if (this.id === 11) {
      console.log(
        "Quark: run: END:",
        options.runId,
        Array.from(elementsToMutate),
        elementsToMutate.size
      );
    }
  }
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
        if (tc(() => element.matches(_path)) && lastSelector.includes(attr)) {
          // console.log("Quark: Lexer: elementIsInPath", true);
          return pathIndex;
        }
      }
    }
    return -1;
  }
  mutateElement({
    element,
    options,
  }: {
    element: HTMLElement;
    options: QuarkOptions;
  }) {
    Object.entries(this.properties ?? {}).forEach(([key, value]) => {
      this.setAttr({
        element: element as QuarkHtmlElement,
        key,
        value,
        options: {
          ...options,
          variables: {
            ...options?.variables,
            ...this.variables,
          },
          rule: this,
        },
      });
    });
    Object.entries(this.variables ?? {}).forEach(([key, value]) => {
      element["__" + key] = FIELD_RESOLVERS.variable({
        element,
        key,
        value,
        options: {
          ...options,
          variables: {
            ...options?.variables,
            ...this.variables,
          },
          rule: this,
        },
        isNull: null,
        oldVal: null,
        newVal: value,
        plain: null,
        hash: null,
      });
      this.variableDefinitions[key] = (el) =>
        el?.closest(this.selector)["__" + key];
    });
  }
  setAttr({ element, key, value, options }): void {
    schedulePaint(() => {
      // @ts-ignore
      FIELD_RESOLVERS[key === "content" ? "content" : "default"]?.({
        element,
        key,
        value,
        options,
      });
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
  