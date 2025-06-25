import type { LexedBlocks } from "./types";

export function lexer(scssString: string): LexedBlocks {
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
            blocks.push(block.trim());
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
        blocks.push(block.trim());
      }
    });
  }
  return blocks;
}

export function addAmpIfNeeded(selector: string): string {
  return selector.startsWith("&") ? selector : "& " + selector;
}
export function replaceAmp(selector: string, parentSelector: string): string {
  return selector.replace(/&/g, parentSelector).trim();
}
export function buildSelectorLine(
  selectorLine: string,
  parentSelector: string = ""
) {
  const allLines = parentSelector
    ? replaceAmp(addAmpIfNeeded(selectorLine.trim()), parentSelector)
    : selectorLine;
  return allLines;
}

export function squeezeExceptStrings(str) {
  // TODO
  return str.trim();
}

// example input: "div span, .my-section['some,thing'] span"
// example output: ["div span", ".my-section['some,thing'] span"]
export function splitCssSelectorOnCommas(selector: string): string[] {
  const selectors: string[] = [];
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

// currently, quark will not watch classes or ids
const ATTRIBUTE_BLACKLIST_REGEXES = [
  /^q-/,
  /^n-/,
  /^on-/,
  /^off-/,
  /^style$/,
  /^class$/,
  /^id$/,
  /^content$/,
];
// example input: "div:not( .red) .my-section span"
// example output: [["div:not( .red)", ".my-section", "span"]]
export function parseCssSelector(selector: string): {
  path: string[];
  attrs: Set<string>;
} {
  // ignores all spaces that are inside parentheses, brackets, or quotes
  let attrs: Set<string> = new Set();
  const path: string[] = [];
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
        const a = attr.substring(1);
        if (!ATTRIBUTE_BLACKLIST_REGEXES.some((regex) => regex.test(a))) {
          attrs.add(a);
        }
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
export function parseExpression(expression: string): LexedBlocks {
  const blocks: LexedBlocks = [];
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

export const extractVarNames = (str: string): string[] =>
  Array.from(str.matchAll(new RegExp("\\$[\\w\\d]+", "g"))).map((r) => r[0]);
