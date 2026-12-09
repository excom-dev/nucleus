/**
 * A docs page shows a file of the repository as one of its code blocks: an
 * empty fenced block whose info string names the file, relative to the page,
 * and optionally a region of it.
 *
 *     ```html include="../../../create-nucleus/templates/cdn/index.html#head"
 *     ```
 *
 * becomes a block holding that file (or the lines of its `#region head`),
 * region markers dropped and the region's shared indentation removed; the
 * language is the one written. The file stays the one source: a template
 * the scaffolder writes, its copy on GitHub and the guide that teaches it.
 *
 * Expanded before a page is rendered, wherever a page is read: the site's
 * metas (`build-package-metas.mjs`), the Markdown mirror (`build-docs.mjs`)
 * and the npm README (`build-npm-readmes.mjs`). A missing file, a missing
 * or empty region, an include block that is not empty, or an info string
 * naming `include=` in any other shape fails the build: a mistyped include
 * never ships as an empty block.
 */
// The region grammar is the scaffolder's: it strips the same markers from what it writes.
import { regionOf, withoutRegions } from "../../create-nucleus/src/regions.mjs";
import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * A fenced block, outermost first, so a block that shows the syntax inside a
 * longer fence is left alone; its closing fence may be longer (CommonMark).
 */
const FENCE =
  /^([ \t]*)((`|~)\3{2,})([^\n]*)\n([\s\S]*?)^[ \t]*\2\3*[ \t]*\r?$/gm;

/** The info string of an include: an optional language, then `include="<file>[#region]"`. */
const INCLUDE = /^(?:([\w+-]+)[ \t]+)?include="([^"#]+)(?:#([\w.-]+))?"$/;

/**
 * The page with every include block replaced by the text it names.
 *
 * @param {string} markdown
 * @param {string} file the page's path, which include paths are relative to
 * @returns {string}
 */
export function expandIncludes(markdown, file) {
  const page = path.relative(process.cwd(), file) || file;
  return markdown.replace(FENCE, (block, indent, fence, _char, info, body) => {
    const include = INCLUDE.exec(info.trim());
    if (!include) {
      if (/(^|\s)include=/.test(info)) {
        throw new Error(
          `${page}: "${info.trim()}" is not an include: write <lang> include="<file>[#region]"`
        );
      }
      return block;
    }
    const [, language = "", target, region] = include;
    const named = `include "${target}${region ? `#${region}` : ""}"`;
    if (body.trim())
      throw new Error(
        `${page}: ${named} must be an empty block, its text comes from the file`
      );
    let text;
    try {
      text = readFileSync(
        path.resolve(path.dirname(file), target),
        "utf8"
      ).replace(/\r\n/g, "\n");
    } catch {
      throw new Error(`${page}: ${named}: no such file`);
    }
    const shown = (
      region ? regionOf(text, region) : withoutRegions(text)
    )?.replace(/^\n+|\s+$/g, "");
    if (shown === undefined)
      throw new Error(`${page}: ${named}: the file has no region "${region}"`);
    if (!shown) throw new Error(`${page}: ${named} is empty`);
    // A fence longer than any run of the same character inside the text.
    const longest = Math.max(
      2,
      ...(shown.match(new RegExp(`${fence[0]}{3,}`, "g")) ?? []).map(
        (run) => run.length
      )
    );
    const open = fence[0].repeat(Math.max(fence.length, longest + 1));
    return [
      `${indent}${open}${language}`,
      ...shown.split("\n").map((line) => (line ? indent + line : line)),
      `${indent}${open}`,
    ].join("\n");
  });
}
