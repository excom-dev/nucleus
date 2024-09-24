import { parse, stringify, Node } from "scss-parser";
import type { Rule, Vars, Block } from "./types";
import { LOGGER } from "../common";

interface Context {
  variables: Vars;
  selector: string;
}

const finder =
  (types: string[]) =>
  (b: Node): boolean => {
    return !!(
      b?.type === types[0] &&
      (types[1] && Array.isArray(b?.value)
        ? b?.value?.find(finder(types.slice(1)))
        : true)
    );
  };

const filterAsts = (ast: Node, types: string[]) => {
  if (Array.isArray(ast.value)) {
    const results = ast.value?.filter(
      (r) =>
        r?.type === types[0] &&
        (Array.isArray(r?.value)
          ? r?.value?.find(finder(types.slice(1)))
          : true)
    );
    return results?.length > 0 ? results : undefined;
  }
};

const buildSelector = (selector: Node, parentSelector: string) => {
  const sel = stringify(selector);
  return (sel.startsWith("&") ? sel : "& " + sel)
    .replace(/&/g, parentSelector?.trim())
    .trim();
};

const addToVars = (newVars: Vars, { variables }: Context) => {
  LOGGER.info(newVars);
  return {
    ...variables,
    ...newVars,
  };
};

const defineVariables = (variableDefs: Node[], context: Context) => {
  LOGGER.info(variableDefs);
  return Object.assign(
    {},
    ...variableDefs.map((def) => ({
      // @ts-ignore
      ["$"+def.value.find(({type}) => type === 'property').value.find(({type}) => type === 'variable').value]:
        // @ts-ignore
        def.value.find(({type}) => type === 'value').value.find(({type}) => type !== 'space').value,
    }))
  );
};

const parseRuleValue = (v: string): string | null => {
  const value = v.trim();
  switch (value) {
    case "none":
      return "null";
    default:
      // should replace string chars?
      return value; //.replace(/["']/g, "");
  }
};

const tempParseBlock = (block: string): Block =>
  Object.assign(
    {},
    ...block
      .trim()
      .slice(1)
      .split(";")
      .map((s: string) => {
        const colonIndex = s.indexOf(":");
        return [s.slice(0, colonIndex).trim(), s.slice(colonIndex + 1).trim()];
      })
      .map(([k, v]) => {
        return k && v ? { [k]: parseRuleValue(v) } : undefined!;
      })
      .filter(Boolean)
  );

const buildRule = (rule: Node, context: Context): Rule[] | undefined => {
  if (Array.isArray(rule.value)) {
    const selectorAst = rule.value.find(({ type }) => type === "selector");
    const block = rule.value.find((b) => b.type === "block");
    if (selectorAst && block) {
      let { variables, selector } = context;
      // update selector
      selector = buildSelector(selectorAst, selector);
      // update variables
      const variableDefs = filterAsts(block, [
        "declaration",
        "property",
        "variable",
      ]);
      if (variableDefs) {
        variables = addToVars(
          defineVariables(variableDefs, { variables, selector }),
          {
            variables,
            selector,
          }
        );
      }

      // recurse
      let subRules: Rule[] = [];
      const ruleDefs = filterAsts(block, ["rule", "block"]);
      if (ruleDefs) {
        subRules = (
          ruleDefs.map(
            (ruleDef) => buildRule(ruleDef, { selector, variables })!
          ) ?? []
        )
          .flat(2)
          .filter(Boolean);
      }

      // run block
      const identifierDefs = filterAsts(block, [
        "declaration",
        "property",
        "identifier",
      ]);
      // LOGGER.info("identifierDefs", identifierDefs)
      if (identifierDefs) {
        // temp stringify
        return [
          ...subRules,
          {
            selector,
            block: tempParseBlock(
              stringify({ type: "block", value: identifierDefs })
            ),
            variables,
          },
        ].flat(2);
      } else {
        return subRules.flat(2);
      }
    }
  }
};

// const recursivelyRemoveProperties = (
//   input,
//   propertiesToRemove = ["next", "start"]
// ) => {
//   if (Array.isArray(input))
//     return input
//       .filter((i) => i.type !== "space")
//       .map((i) => recursivelyRemoveProperties(i, propertiesToRemove));
//   else if (typeof input === "object") {
//     return {
//       type: input.type,
//       value: recursivelyRemoveProperties(input.value, propertiesToRemove),
//     };
//   } else {
//     return input;
//   }
// };

export default (text: string, variables: Vars): Rule[] | undefined => {
  const ast = parse(text.replace(/\s\s|\n/g, "").trim());
  if (Array.isArray(ast.value)) {
    return (ast.value as Node[])
      .map((rule) => buildRule(rule, { selector: "", variables })!)
      .flat(2)
      .filter(Boolean);
  }
};

