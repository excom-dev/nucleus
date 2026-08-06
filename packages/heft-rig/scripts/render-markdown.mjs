/**
 * Markdown → HTML for `package-meta.json`.
 *
 * Full README bodies use `renderMarkdown` (fenced blocks become inert
 * `<include-content data-language>` wrappers; headings get stable `md-*`
 * ids). CEM / JSDoc description strings use `renderMarkdownInline` so
 * backticks, emphasis, etc. become HTML without wrapping `<p>` tags.
 */
import { marked } from "marked";

const escapeHtml = (s = "") =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

marked.use({
  renderer: {
    heading({ tokens, depth }) {
      const text = this.parser.parseInline(tokens);
      const slug = text
        .replace(/<[^>]+>/g, "")
        .toLowerCase()
        .replace(/[^\w]+/g, "-")
        .replace(/^-|-$/g, "");
      return `<h${depth} id="md-${slug}">${text}</h${depth}>\n`;
    },
    code({ text, lang }) {
      const language = (lang ?? "").split(/\s+/)[0] ?? "";
      return `<include-content data-language="${escapeHtml(language)}"><template>${escapeHtml(text)}</template></include-content>\n`;
    },
  },
});

export function renderMarkdown(md) {
  return md ? marked.parse(md, { async: false }) : "";
}

/** Inline markdown (e.g. `` `code` `` → `<code>code</code>`) for CEM fields. */
export function renderMarkdownInline(md) {
  return md ? marked.parseInline(md, { async: false }) : "";
}
