// scss parser

type NestedBlocks = Array<string | NestedBlocks>;

// recurses on itself when it finds a nested block
// example:
const example = recursivelyParseBlocks(
  "body{position:relative;span{color:red;}}"
);
assert.deepEqual(example, [
  "body",
  ["position:relative", "span", ["color:red"]],
]);

function recursivelyParseBlocks(scssString: string): NestedBlocks {
  const blocks: NestedBlocks = [];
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
        blocks.push(recursivelyParseBlocks(currentBlock));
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

// NestedBlocks example: ["body",["position:relative", "span", ["color:red"]]]
(() => {
  const buildSelector = (sel, parentSelector) => {
    return (sel.startsWith("&") ? sel : "& " + sel)
      .replace(/&/g, parentSelector?.trim())
      .trim();
  };
  function squeezeExceptStrings(str) {
    // TODO
    return str.trim();
  }

  const rules = [];
  class Rule {
    selector: string;
    properties: Record<string, string> = {};
    variables: Record<string, string> = {};
    parent?: Rule;
    constructor([selector, block]: NestedBlocks, parent?: Rule) {
      this.selector = buildSelector(
        (selector as string).trim(),
        parent?.selector
      );
      this.parent = parent;
      for (let i = 0; i < block.length; i++) {
        // if it starts with a dollar sign, it's a variable
        const line = block[i];
        if (typeof line === "string") {
          const nextLine = block[i + 1];
          if (Array.isArray(nextLine)) {
            new Rule([line, nextLine], this);
            i = i + 2;
          } else if (line.includes(":")) {
            const [_key, _value] = line.split(":");
            const key = _key.trim();
            const value = squeezeExceptStrings(_value);
            this[key.startsWith("$") ? "variables" : "properties"][key] = value;
          }
        }
      }
      rules.push(this);
    }
  }
  new Rule(nested);
  return rules;
})();

// regex to minify scss. squeezes all spaces and removes newlines
const minifyScss = (scssString: string): string =>
  scssString.replace(/\s+|\n/g, " ");
