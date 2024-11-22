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

export class QuarkInstance {
  rules: Rule[] = [];
  host: HTMLElement;
  src: string;
  hash: string;
  options: QuarkOptions;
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
    this.rules?.forEach((rule) => {
      rule.run(mutationMap, {
        host: this.host,
        options: this.options,
      });
    });
  }
  runAll() {
    console.log("Quark: runAll", this.host);
    const mutationMap = new Map();
    mutationMap.set(this.host, new Set(["childList"]));
    this.run(mutationMap);
  }
}
export default QuarkInstance;

export class Rule {
  selector: string;
  paths: string[][];
  attrs: Set<string>;
  selectorLines: string[];
  properties: Record<string, string> = {};
  variables: Record<string, string> = {};
  variableDefinitions: Record<string, any> = {};
  parent?: Rule;
  constructor(
    quarkInstance: QuarkInstance,
    [_selector, block]: LexedBlocks,
    parent?: Rule
  ) {
    const selector = (_selector as string).trim();
    this.selectorLines = buildSelectorLines(
      splitCssSelectorOnCommas(selector),
      parent?.selectorLines
    );
    this.selector = this.selectorLines.join(", ");
    const selectorResult = parseCssSelector(this.selectorLines);
    this.paths = selectorResult.path;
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
        }
      }
    }
    const hasPropertiesOrVariables =
      Object.keys(this.properties).length > 0 ||
      Object.keys(this.variables).length > 0;
    if (hasPropertiesOrVariables) {
      quarkInstance.rules.push(this);
    }
    childRulesToCreate.forEach((args) => new Rule(args[0], args[1], this));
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
    const finalSelector = this.paths.slice(-1)[0];
    mutationMap?.forEach((attrs, element) => {
      [...attrs]
        .sort((a, b) => {
          if (a === "childList") {
            return -1;
          } else if (b === "childList") {
            return 1;
          } else {
            return 0;
          }
        })
        .forEach((attr) => {
          if (attr === "childList") {
            const scope = element;
            if (
              // if host itself added children
              host === scope &&
              scope.matches(this.selector)
            ) {
              console.log(
                "Quark: run: SELF:",
                [host],
                "- self added children -",
                "\n\n              " + this.selector,
                [this.variables, this.properties]
              );
              elementsToMutate.add(host);
            } else if (
              // if matching children were added
              host.contains(scope)
            ) {
              const matchedEls = scope?.querySelectorAll(this.selector);
              if (matchedEls.length) {
                const isInit = scope === host;
                console.log(
                  `Quark: run: ${isInit ? "INIT:" : "TREE:"}`,
                  [scope],
                  `- found matching children -`,
                  [...matchedEls],
                  "\n\n              " + this.selector,
                  [this.variables, this.properties]
                );
                matchedEls.forEach((el) =>
                  elementsToMutate.add(el as HTMLElement)
                );
              }
            }
          } else {
            if (
              // check if attr-changed-element directly matches the selector. also captures host changes
              element.matches(this.selector) &&
              // do not run rule if changed attr is not in finalSelector... this may be too aggressive, TBD
              finalSelector.includes(attr)
            ) {
              console.log(
                "Quark: run: ATTR:",
                [element],
                "- attr changed -",
                attr,
                "\n\n              " + this.selector,
                [this.variables, this.properties]
              );
              elementsToMutate.add(element as HTMLElement);
            } else {
              // if any attr-changed-element is in selector path
              // do not run rule if changed attr is not in path... this may be too aggressive, TBD
              const matchedSelectorLineIndices = this.elementIsInPath(
                element,
                attr
              );
              if (matchedSelectorLineIndices.size) {
                matchedSelectorLineIndices.forEach((lineIndex) => {
                  const selectorLine = this.selectorLines[lineIndex];
                  const matchedEls = host?.querySelectorAll(selectorLine);
                  if (matchedEls.length) {
                    console.log(
                      "Quark: run: PATH:",
                      [host],
                      `- ${"path changed from attr"} -`,
                      [element],
                      attr,
                      [...matchedEls],
                      "\n\n              " + selectorLine,
                      [this.variables, this.properties]
                    );
                    matchedEls.forEach((el) =>
                      elementsToMutate.add(el as HTMLElement)
                    );
                  }
                });
              }
            }
          }
        });
    });
    elementsToMutate.forEach((element) => {
      this.mutateElement({ element: element as HTMLElement, options });
    });
  }
  elementIsInPath(element: HTMLElement, attr: string): Set<number> {
    // iterate over this.paths
    // console.log("Quark: Lexer: elementIsInPath", this.selector, element);
    const matchedSelectorLineIndeces = new Set<number>();
    for (let pathIndex = 0; pathIndex < this.paths.length; pathIndex++) {
      let path = this.paths[pathIndex]?.slice(0, -1);
      if (path.length) {
        // TODO: backwards or forwards loop more efficient in most cases?
        for (let t = path.length - 1; t >= 0; t--) {
          const lastSelector = path[t];
          let _path = path.slice(0, t).join(" ") + " " + lastSelector;
          // try/catch needed for stuff like ["div", ">"], which will error
          if (tc(() => element.matches(_path)) && lastSelector.includes(attr)) {
            // console.log("Quark: Lexer: elementIsInPath", true);
            matchedSelectorLineIndeces.add(pathIndex);
            break;
          }
        }
      } else {
        break;
      }
    }
    return matchedSelectorLineIndeces;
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
      this.variableDefinitions[key] = FIELD_RESOLVERS.variable({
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
  parentSelectorLines: string[] = []
) {
  const allLines = parentSelectorLines?.length
    ? selectorLines.map((_selector) => {
        const selector = addAmpIfNeeded(_selector.trim());
        return parentSelectorLines.map((line) => replaceAmp(selector, line));
      })
    : selectorLines;
  return allLines.flat();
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
function parseCssSelector(selectorLines: string[]): {
  path: string[][];
  attrs: Set<string>;
  selectorLines: string[];
} {
  // ignores all spaces that are inside parentheses, brackets, or quotes
  let attrs: Set<string> = new Set();
  const path = selectorLines.map((selector) => {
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
    return path;
  });
  return { path, attrs };
}
