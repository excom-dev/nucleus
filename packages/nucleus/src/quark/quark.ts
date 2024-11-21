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
    new Rule(this, lexed);
  }
  run({ elements, all = false }: { elements?: HTMLElement[]; all?: boolean }) {
    if (this.rules.length) {
      if (!this._debug_time) {
        this._debug_time = Date.now();
      }
      console.log(
        "Quark: Lexer: run " + (all ? "all" : "elements"),
        [this],
        [elements],
        Date.now() - this._debug_time
      );
      this._debug_time = Date.now();
    }
    this.rules?.forEach((rule) => {
      rule.run({ host: this.host, elements, all, options: this.options });
    });
  }
}
export default QuarkInstance;

export class Rule {
  selector: string;
  paths: string[][];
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
    this.paths = parseCssSelectorIntoPath(this.selector);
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
          const [_key, _value] = line.split(":");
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
    childRulesToCreate.forEach(
      (args) =>
        new Rule(args[0], args[1], hasPropertiesOrVariables ? this : parent)
    );
  }
  run({
    host,
    elements,
    all = false,
    options,
  }: {
    host: HTMLElement;
    elements?: HTMLElement[];
    all?: boolean;
    options: QuarkOptions;
  }) {
    const _all =
      all || elements?.some((element) => this.elementIsInPath(element));
    const _elements = _all ? host.querySelectorAll(this.selector) : elements;
    if (_elements.length) {
      _elements.forEach((element) => {
        if (_all || element.matches(this.selector)) {
          this.mutateElement({ element, options });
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
        },
      });
    });
    Object.entries(this.variables ?? {}).forEach(([key, value]) => {
      this.variableDefinitions[key] = FIELD_RESOLVERS.variable({
        element,
        key,
        value,
        options,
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
        options: { ...options, rule: this },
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
// example output: ["div:not( .red)", ".my-section", "span"]
function parseCssSelectorIntoPath(_selector: string): string[][] {
  const selectors = splitCssSelectorOnCommas(_selector);
  // ignores all spaces that are inside parentheses, brackets, or quotes
  return selectors.map((selector) => {
    const path = [];
    let current = "";
    let depth = 0;
    for (let i = 0; i < selector.length; i++) {
      const char = selector[i];
      if (char === "(" || char === "[") {
        depth++;
      } else if (char === ")" || char === "]") {
        depth--;
      }
      if (char === " " && depth === 0) {
        current && path.push(current);
        current = "";
      } else {
        current += char;
      }
    }
    current && path.push(current);
    return path;
  });
}
