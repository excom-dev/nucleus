export type * from "./types";
import { schedulePaint } from "./paint";
import { FIELD_RESOLVERS, VALUE_RESOLVERS } from "./resolvers";
import type {
  ContextFieldValue,
  QuarkHtmlElement,
  QuarkOptions,
  MutationMap,
} from "./types";
import { tc } from "../common";

type LexedBlocks = Array<string | LexedBlocks>;
let quarkIdTotal = 0;
export class QuarkInstance {
  id: number;
  rules: Rule[] = [];
  host: HTMLElement;
  src: string;
  hash: string;
  options: QuarkOptions;
  ruleIdTotal: number = 0;
  constructor({
    host,
    src,
    hash,
    options,
  }: {
    host: HTMLElement;
    src: string;
    hash: string;
    options: QuarkOptions;
  }) {
    this.id = quarkIdTotal;
    quarkIdTotal++;
    this.host = host;
    this.src = src;
    this.hash = hash;
    this.options = options;
    const minified = minifyScss(src);
    const lexed = lexer(minified);
    for (let i = 0; i < lexed.length; i += 2) {
      new Rule(this, [lexed[i], lexed[i + 1]]);
    }
  }
  run(mutationMap: MutationMap) {
    // console.log(`Quark: run: changes: id: ${this.id}`, new Map(mutationMap));
    this.rules?.forEach((rule) => {
      rule.run(mutationMap, {
        host: this.host,
        options: {
          runId: generateID(),
          ...this.options,
        },
      });
    });
  }
  runAll() {
    console.log("Quark: runAll", this.host);
    const mutationMap = new Map();
    mutationMap.set(this.host, new Set(["RUN_ALL"]));
    this.run(mutationMap);
  }
}
export default QuarkInstance;

export class Rule {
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
    quarkInstance: QuarkInstance,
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
          this[key.startsWith("$") ? "_variables" : "_properties"][key] = parseExpression(value);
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
        if (attr) console.log("    Quark: run: ATTR:",[element],"- attr changed -",attr,"\n\n              " + options?.runId + " | #"+ this.id + " | " + this.numberOfRuns + " |     " + this.selector,[this.variables, this.properties]);
        else console.log("    Quark: run: SELF:",[host],"- self added children -","\n\n              " + options?.runId + " | #"+ this.id + " | " + this.numberOfRuns + " |     " + this.selector,[this.variables, this.properties]);
        }
      };
      const queueNewChildrenMutation = (attr?: string) => {
        this.numberOfRuns++;
        newAncestors.push(element);
        ranSelector = true;
        // debug
        if (this.id === 11) {
        console.log(`    Quark: run: ${attr || "TREE:"}`,[element],`- queue new children selector -`,"\n\n              " + options?.runId + " | #"+ this.id + " | " + this.numberOfRuns + " |     " + this.selector,[this.variables, this.properties]);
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
          console.log("    Quark: run: PATH:",[element],`- ${"path changed from attr"} -`,attr,"\n\n              " + options?.runId + " | #"+ this.id + " | " + this.numberOfRuns + " |     " + this.selector,[this.variables, this.properties]);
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
    const _pathAncestors = pathAncestors.find((elements) => {
      if (elements?.length) {
        // to break out of the loop
        return elements;
      }
    }) || [];
    // find the most distant ancestors
    [..._pathAncestors, ...newAncestors].forEach((ancestor, _, arr) => {
      const ancestorHasAncestor = arr.find((el) => el !== ancestor && el.contains(ancestor))
      if (!ancestorHasAncestor) {
        const matchedEls = ancestor?.querySelectorAll(this.selector);
        matchedEls.forEach((el) => elementsToMutate.add(el as HTMLElement));
        if (this.id === 11) {
          console.log("    Quark: run: SELECTOR:",[ancestor], [...matchedEls],"\n\n              " + options?.runId + " | #"+ this.id + " | " + this.numberOfRuns + " |     " + this.selector,[this.variables, this.properties]);
        }
      }
    })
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
      element["__"+key] = FIELD_RESOLVERS.variable({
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
      this.variableDefinitions[key] = (el) => el?.closest(this.selector)["__" + key]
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

function lexer(scssString: string): LexedBlocks {
  const blocks: LexedBlocks = [];
  let currentBlock = "";
  let depth = 0;
  for (let i = 0; i < scssString.length; i++) {
    const char = scssString[i];
    if (char === "{") {
      depth++;
      if (depth === 1) {
        currentBlock.split(";").forEach((block) => {
          if (block && !block.match(/^\s+$/)) {
            blocks.push(block);
          }
        });
        currentBlock = "";
      } else {
        currentBlock += char;
      }
    } else if (char === "}") {
      depth--;
      if (depth === 0) {
        blocks.push(lexer(currentBlock));
        currentBlock = "";
      } else {
        currentBlock += char;
      }
    } else {
      currentBlock += char;
    }
  }
  if (currentBlock.length > 0) {
    currentBlock.split(";").forEach((block) => {
      if (block && !block.match(/^\s+$/)) {
        blocks.push(block);
      }
    });
  }
  return blocks;
}

function addAmpIfNeeded(selector: string): string {
  return selector.startsWith("&") ? selector : "& " + selector;
}
function replaceAmp(selector: string, parentSelector: string): string {
  return selector.replace(/&/g, parentSelector).trim();
}
function buildSelectorLines(
  selectorLines: string[],
  parentSelector: string = ""
) {
  const allLines = parentSelector
    ? selectorLines.map((_selector) => {
        const selector = addAmpIfNeeded(_selector.trim());
        return replaceAmp(selector, parentSelector);
      })
    : selectorLines;
  return allLines;
}

function squeezeExceptStrings(str) {
  // TODO
  return str.trim();
}

// regex to minify scss. squeezes all spaces and removes newlines
function minifyScss(scssString: string): string {
  return scssString.replace(/\s+|\n/g, " ");
}

// example input: "div span, .my-section['some,thing'] span"
// example output: ["div span", ".my-section['some,thing'] span"]
function splitCssSelectorOnCommas(selector: string): string[] {
  const selectors = [];
  let current = "";
  let depth = 0;
  for (let i = 0; i < selector.length; i++) {
    const char = selector[i];
    if (char === "(" || char === "[") {
      depth++;
    } else if (char === ")" || char === "]") {
      depth--;
    }
    if (char === "," && depth === 0) {
      current && selectors.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  current && selectors.push(current);
  return selectors;
}

// example input: "div:not( .red) .my-section span"
// example output: [["div:not( .red)", ".my-section", "span"]]
function parseCssSelector(selector: string): {
  path: string[];
  attrs: Set<string>;
} {
  // ignores all spaces that are inside parentheses, brackets, or quotes
  let attrs: Set<string> = new Set();
  const path = [];
  let current = "";
  let depth = 0;
  for (let i = 0; i < selector.length; i++) {
    const char = selector[i];
    if (char === "(" || char === "[") {
      depth++;
    } else if (char === ")") {
      depth--;
    } else if (char === "]") {
      depth--;
      current?.match?.(/\[[\w-]*/g)?.forEach?.((attr) => {
        attrs.add(attr.substring(1));
      });
    }
    if (char === " " && depth === 0) {
      if (current) {
        path.push(current);
      }
      current = "";
    } else {
      current += char;
    }
  }
  if (current) {
    path.push(current);
  }

  return { path, attrs };
}
// example input: "iterate('#template-sightings', data(&).body)"
// example output: ["iterate", ["'#template-sightings'", "data", ['&'], ".body"]]
function parseExpression(expression: string): string[] {
  const blocks = [];
  let currentBlock = "";
  let depth = 0;
  for (let i = 0; i < expression.length; i++) {
    const char = expression[i];
    if (char === "(") {
      depth++;
      if (depth === 1) {
        currentBlock.split(",").forEach((block) => {
          if (block) {
            blocks.push(block.trim());
          }
        });
        currentBlock = "";
      } else {
        currentBlock += char;
      }
    } else if (char === ")") {
      depth--;
      if (depth === 0) {
        blocks.push(parseExpression(currentBlock));
        currentBlock = "";
      } else {
        currentBlock += char;
      }
    } else {
      currentBlock += char;
    }
  }
  if (currentBlock.length > 0) {
    currentBlock.split(",").forEach((block) => {
      if (block) {
        blocks.push(block.trim());
      }
    });
  }
  return blocks;
}

function generateID() {
  return Math.random().toString(36).substring(2, 10);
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
