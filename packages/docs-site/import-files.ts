import {
  htmlCustomElements,
  quark,
} from "@excom-dev/nucleus-quark-highlighter/shiki";
import { html } from "js-beautify";
import { createHighlighter } from "shiki";

/**
 * Loads each workspace package's prebuilt `support/package-meta.json`
 * (emitted by `rush build:package-metas`). The docs site does not assemble
 * CEMs, demos, or install metadata at runtime — it just indexes those files
 * and exposes thin getters for Quark. `readme` is already HTML.
 */

export type ElementApi = {
  tag?: string;
  summary?: string;
  kind: "class" | "mixin";
  attributes: Record<string, unknown>[];
  events: Record<string, unknown>[];
  slots: Record<string, unknown>[];
  cssProperties: Record<string, unknown>[];
  cssClasses: Record<string, unknown>[];
  cssAliases: Record<string, unknown>[];
  listens: Record<string, unknown>[];
  defaultActions: Record<string, unknown>[];
  expectedChildren: Record<string, unknown>[];
};

export type Installation = {
  name: string;
  shortName: string;
  version: string;
  description?: string;
  packageType?: string;
  install: { npm: string };
  imports: { js: string; css?: string; html?: string };
  cdn?: string;
  peerDependencies: { name: string; version: string }[];
};

export type PackageMeta = {
  shortName: string;
  package: {
    name: string;
    version: string;
    description?: string;
    peerDependencies?: Record<string, string>;
    excom?: { packageType?: string; documented?: boolean };
    exports?: Record<string, unknown>;
  };
  demos: Record<string, string>;
  /** Pre-rendered README HTML (from `support/docs/README.md` at build time). */
  readme?: string;
  installation?: Installation;
  elementApis: ElementApi[];
  exportedFiles: Record<string, unknown>;
};

export type PackageMetaIndex = {
  packageType: string;
  shortName: string;
  version: string;
}[];

export const fileNameOf = (p: string): string => p.split("/").pop()!;

export const getPackagesByType = (
  packageMetas: PackageMetaIndex,
  type: string
) => packageMetas.filter((pkg) => pkg?.packageType === type).sort();

export const getDemoSource = (
  packageMeta: PackageMeta,
  demoName: string
): string | undefined => packageMeta?.demos[demoName];

export function unescapeHtml(s?: string): string {
  return s
    ? s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    : "";
}

export function getDemoRef() {
  return (
    document.querySelector(
      "include-content:has([aria-label='demo'])"
    ) as HTMLElement
  )?.dataset.demoRef;
}

/** Dual themes for prefers-color-scheme (dark bg overridden in CSS). */
const SHIKI_THEMES = {
  light: "light-plus",
  dark: "dark-plus",
} as const;

const highlighter = await createHighlighter({
  themes: [SHIKI_THEMES.light, SHIKI_THEMES.dark],
  langs: [
    "html",
    "javascript",
    "typescript",
    "css",
    "scss",
    "bash",
    "text",
    quark,
    htmlCustomElements,
  ],
});

if (import.meta.hot) {
  // Oniguruma WASM is not GC'd, so
  // multiple createHighlighter() calls (and HMR recreations without dispose)
  // retain heaps until a full reload.
  import.meta.hot.dispose(() => {
    highlighter.dispose();
  });
}

/** Short keys used in Quark / markdown → Shiki language ids. */
const SHIKI_LANG: Record<string, string> = {
  html: "html",
  js: "javascript",
  javascript: "javascript",
  ts: "typescript",
  typescript: "typescript",
  scss: "scss",
  css: "css",
  bash: "bash",
  txt: "text",
  text: "text",
  quark: "quark",
};

// Empty `.line` spans collapse to 0 height in the overlay (so trailing
// newlines disappear and the textarea caret drifts). A ZWSP keeps the
// line box. Also normalize CR / CRLF so Windows-style endings split.
const preserveEmptyLines = {
  line(node: { children: Array<{ type: string; value?: string }> }) {
    if (node.children.length === 0) {
      node.children.push({ type: "text", value: "\u200B" });
    }
  },
};

export const renderLang = (
  val: string,
  lang: string,
  { includeCopyButton = false }: { includeCopyButton?: boolean } = {}
) => {
  if (!val) return "";
  const shikiLang = SHIKI_LANG[lang] ?? lang;
  let html = highlighter.codeToHtml(val.replace(/\r\n?/g, "\n"), {
    lang: shikiLang,
    themes: SHIKI_THEMES,
    defaultColor: false,
    transformers: [preserveEmptyLines],
  });
  if (includeCopyButton) {
    html += `<div bind-copy-button></div>`;
  }
  return html;
};
export const renderLangCopy = (val: string, lang: string) =>
  renderLang(val, lang, { includeCopyButton: true });

export const _renderPre =
  ({ shouldFormat }: { shouldFormat: boolean }) =>
  (e) => {
    const target = e.detail?.target || e.target;
    const value = target.value ?? target.innerHTML;
    e.target.parentElement.querySelector("[data-highlight]").innerHTML =
      renderLang(shouldFormat ? formatCode(value) : value, "html");
  };

export const renderPreFormatted = _renderPre({ shouldFormat: true });

export const renderPre = _renderPre({ shouldFormat: false });

export function updateTemplate(e) {
  const demoRoot = this.closest(".live-demo");
  const template = demoRoot.querySelector("[aria-label='preview'] > template");
  template.innerHTML = e.target.value;
}

export function formatCode(s: string): string {
  return html(s.replace(/\n+$/, ""), {
    wrap_line_length: 80,
  });
}

export function copySource(e) {
  // some templates are code examples, some are real elements
  const isCodeText = e.target.matches?.(".shiki");
  navigator.clipboard.writeText(
    e.target[isCodeText ? "textContent" : "innerHTML"]
  );
}

export const resetDemo = (src: string) => (e) => {
  const demoRoot = e.target.closest(".live-demo");
  const textarea = demoRoot.querySelector("textarea");
  textarea.value = src;
  textarea.dispatchEvent(new Event("input", { bubbles: true }));
};

export const buildGitHubLink = (
  packageName: string,
  demoName?: string
): string => {
  const demoPath = demoName ? `support/demos/${demoName}.html` : "";
  return `https://github.com/excom-dev/monorepo/tree/main/packages/${packageName}/${demoPath}`;
};

export const toggleAdvancedDocs = (e) => {
  if (e.target.checked) {
    document.querySelector("main")!.dataset.advancedDocs = "";
  } else {
    delete document.querySelector("main")!.dataset.advancedDocs;
  }
};

export const upgradeTemplateCode = (e) => {
  const template = e.target.querySelector("template");
  const language = e.target.getAttribute("data-language");
  const content = template.innerHTML;
  if (!content) return;
  template.innerHTML = renderLang(unescapeHtml(content), language || "txt", {
    includeCopyButton: true,
  });
};

export const unescapeCssType = (type: string): string => {
  return type.replace(/&lt;/g, "<").replace(/&gt;/g, ">");
};

export const sumLengths = (...lists: any[]): number =>
  lists.reduce((sum, list) => sum + (list?.length ?? 0), 0);

export const addLengths = (...lists: any[]): string =>
  "(" + sumLengths(...lists) + ")";

export const joinSelectors = (selectors?: string[]): string =>
  (selectors ?? []).join(", ");

export const pickDefault = (item: any): string => {
  return item.type === "boolean" ? "false" : (item.default ?? "null");
};

export const setDemoId = (packageName: string, demoRef: string): string => {
  return `demo-${packageName}-${demoRef}`;
};
