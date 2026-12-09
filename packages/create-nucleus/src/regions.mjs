/**
 * Named regions in a template file, so a guide can show part of it: a line
 * holding only a `#region <name>` / `#endregion` comment in the file's own
 * syntax (`<!-- -->`, `/* *\/` or `//`), a label after the name allowed. The
 * scaffolder drops those lines from every file it writes; the docs build
 * (heft-rig `doc-includes.mjs`) reads a region through `regionOf()`.
 */

/** A marker line: `<!-- #region head -->`, `/* #endregion *\/`, `// #region name its label`; CRLF too. */
const MARKER =
  /^[ \t]*(?:<!--|\/\*|\/\/)[ \t]*#(?:region[ \t]+([\w.-]+)|endregion\b)(?:[ \t][^\r\n]*?)?[ \t]*(?:-->|\*\/)?[ \t]*\r?$/;

/**
 * The text without its marker lines.
 *
 * @param {string} text
 * @returns {string}
 */
export const withoutRegions = (text) =>
  text
    .split("\n")
    .filter((line) => !MARKER.test(line))
    .join("\n");

/**
 * The lines between `#region <name>` and the `#endregion` that closes it,
 * nested markers dropped, indented as little as the least indented line,
 * with `\n` line ends. `undefined` when the file has no such region, or
 * never closes it.
 *
 * @param {string} text
 * @param {string} name
 * @returns {string | undefined}
 */
export function regionOf(text, name) {
  const lines = text.split("\n");
  const start = lines.findIndex((line) => MARKER.exec(line)?.[1] === name);
  if (start < 0) return undefined;
  let depth = 0;
  const body = [];
  for (const line of lines.slice(start + 1)) {
    const marker = MARKER.exec(line);
    if (marker) {
      depth += marker[1] ? 1 : -1;
      if (depth < 0) return dedent(body);
      continue;
    }
    body.push(line.replace(/\r$/, ""));
  }
  return undefined;
}

/** The lines joined, the indentation every non-blank line shares removed. */
const dedent = (lines) => {
  const indents = lines.filter((line) => line.trim()).map((line) => /^[ \t]*/.exec(line)[0].length);
  const cut = indents.length ? Math.min(...indents) : 0;
  return lines.map((line) => line.slice(cut)).join("\n");
};
