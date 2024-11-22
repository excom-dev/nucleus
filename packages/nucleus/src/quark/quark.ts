export type * from "./types";
import { schedulePaint } from "./paint";
import { FIELD_RESOLVERS, VALUE_RESOLVERS } from "./resolvers";
import type {
  ContextFieldValue,
  QuarkHtmlElement,
  QuarkOptions,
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
  run({ scope, elements }: { scope?: HTMLElement; elements?: HTMLElement[] }) {
    this.rules?.forEach((rule) => {
      rule.run({ scope: scope ?? this.host, elements, options: this.options });
    });
  }
}
export default QuarkInstance;

export class Rule {
  selector: string;
  paths?: string[][];
  attrs?: Set<string>;
  properties: Record<string, string> = {};
  variables: Record<string, string> = {};
  variableDefinitions: Record<string, any> = {};
  parent?: Rule;
  constructor(
    quarkInstance: QuarkInstance,
    [selector, block]: LexedBlocks,
    parent?: Rule
  ) {
    this.selector = (selector as string).trim();
    this.parent = parent;
    const childRulesToCreate = [];
    for (let i = 0; i < block.length; i++) {
      // if it starts with a dollar sign, it's a variable
      const line = block[i];
      if (typeof line === "string") {
        const nextLine = block[i + 1];
        if (Array.isArray(nextLine)) {
          childRulesToCreate.push([
            quarkInstance,
            [buildSelector(line as string, this.selector), nextLine],
          ]);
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
      const selectorResult = parseCssSelector(this.selector);
      this.paths = selectorResult.path;
      this.attrs = selectorResult.attrs;
    }
    childRulesToCreate.forEach(
      (args) =>
        new Rule(args[0], args[1], hasPropertiesOrVariables ? this : parent)
    );
  }
  run({
    scope,
    elements,
    options,
  }: {
    scope: HTMLElement;
    elements?: HTMLElement[];
    options: QuarkOptions;
  }) {
    const didPathMutate = elements?.some((element) =>
      this.elementIsInPath(element)
    );
    if (!elements || didPathMutate) {
      // if some element in the path mutated or was appended,
      // we need to run the rule on all elements
      const elementsToMutate = [
        ...scope?.querySelectorAll(this.selector),
        // this is needed because host needs to be able to match itself
        // for example, ".my-element" will not match if host is "div.my-element"
        // but the above will work if selecting ".my-element span" for some reason
        scope?.matches(this.selector) ? scope : undefined,
      ].filter(Boolean);
      if (elementsToMutate.length) {
        elementsToMutate.forEach((element) => {
          this.mutateElement({ element: element as HTMLElement, options });
        });
      }
    } else {
      // check if mutated element directly matches the selector
      elements.forEach((element) => {
        if (element.matches(this.selector)) {
          this.mutateElement({ element: element as HTMLElement, options });
        }
      });
    }
  }
  elementIsInPath(element: HTMLElement): boolean {
    // iterate over this.paths
    // console.log("Quark: Lexer: elementIsInPath", this.selector, element);
    for (let i = 0; i < this.paths.length; i++) {
      let path = this.paths[i]?.slice(0, -1);
      if (path.length) {
        // TODO: backwards or forwards loop more efficient in most cases?
        for (let t = path.length - 1; t >= 0; t--) {
          let _path = path.slice(0, t + 1);
          // try/catch needed for stuff like ["div", ">"], which will error
          if (tc(() => element.matches(_path.join(" ")))) {
            // console.log("Quark: Lexer: elementIsInPath", true);
            return true;
          }
        }
      } else {
        break;
      }
    }
    return false;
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

// LexedBlocks example: ["body",["position:relative", "span", ["color:red"]]]
function buildSelector(_selector: string, parentSelector: string = "") {
  const selector = _selector.trim();
  return (selector.startsWith("&") ? selector : "& " + selector)
    .replace(/&/g, parentSelector?.trim())
    .trim();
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
function parseCssSelector(_selector: string): {
  path: string[][];
  attrs: Set<string>;
} {
  const selectors = splitCssSelectorOnCommas(_selector);
  // ignores all spaces that are inside parentheses, brackets, or quotes
  let attrs: Set<string> = new Set();
  const path = selectors.map((selector) => {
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
