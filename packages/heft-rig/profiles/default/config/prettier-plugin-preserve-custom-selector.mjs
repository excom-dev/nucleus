/**
 * Prettier plugin: preserve `@custom-selector` at-rules verbatim.
 *
 * Wraps Prettier's built-in CSS/SCSS/Less parsers and printer.
 * During parse, every `@custom-selector` at-rule is tagged with the
 * exact slice of the source text it came from. During print, tagged
 * nodes are emitted unchanged so Prettier never reflows them.
 */

import * as postcssPlugin from "prettier/plugins/postcss";

const MARK = "__preserveCustomSelector";

function walk(node, visit) {
  visit(node);
  for (const child of node.nodes ?? []) walk(child, visit);
}

function isCustomSelectorAtRule(node) {
  return (
    node &&
    (node.type === "css-atrule" || node.type === "atrule") &&
    node.name === "custom-selector"
  );
}

function getOffsetRange(node) {
  const start = node?.source?.start?.offset;
  const end = node?.source?.end?.offset;
  if (typeof start !== "number" || typeof end !== "number") return null;
  return [start, end];
}

function wrapParser(originalParser) {
  return {
    ...originalParser,
    async parse(text, options) {
      const ast = await originalParser.parse(text, options);
      walk(ast, (node) => {
        if (!isCustomSelectorAtRule(node)) return;
        const range = getOffsetRange(node);
        if (!range) return;
        const [start, end] = range;
        // postcss `end.offset` semantics vary across versions
        // (inclusive vs. exclusive). Try both, then trim and ensure
        // the slice ends in exactly one semicolon.
        const candidates = [text.slice(start, end), text.slice(start, end + 1)];
        let raw = candidates.find((c) => c.trimEnd().endsWith(";")) ?? candidates[1];
        raw = raw.trimEnd();
        if (!raw.endsWith(";")) raw += ";";
        node[MARK] = raw;
      });
      return ast;
    },
  };
}

function wrapPrinter(originalPrinter) {
  return {
    ...originalPrinter,
    print(path, options, print) {
      const node =
        typeof path.getValue === "function" ? path.getValue() : path.node;
      if (node && node[MARK]) return node[MARK];
      return originalPrinter.print(path, options, print);
    },
  };
}

const wrappedParsers = {};
for (const [name, parser] of Object.entries(postcssPlugin.parsers ?? {})) {
  wrappedParsers[name] = wrapParser(parser);
}

const wrappedPrinters = {};
for (const [name, printer] of Object.entries(postcssPlugin.printers ?? {})) {
  wrappedPrinters[name] = wrapPrinter(printer);
}

export const parsers = wrappedParsers;
export const printers = wrappedPrinters;
