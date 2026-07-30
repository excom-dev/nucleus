import { marked } from "marked";
import { createHighlighter } from "shiki";
import { html } from "js-beautify";
import { flattenCem, type Cem, type ElementApi } from "./cem";

export type { ElementApi } from "./cem";

/**
 * Indexes every workspace package's docs assets so the aggregator can render
 * them without authoring any per-package registration. Sources:
 *
 *   1. support/demos/{scenario}.html               - runnable HTML snippets
 *   2. support/docs/README.md                      - prose documentation
 *   3. support/custom-elements.json                - CEM emitted by
 *                                                    `rush build:cem` via the
 *                                                    heft-rig analyzer
 *   4. package.json                                - install metadata
 *                                                    (name, version,
 *                                                    peerDependencies,
 *                                                    excom.packageType)
 *   5. <pkg>.css at the package root               - presence flips on the
 *                                                    "@import …" line shown
 *                                                    in the install section
 *
 * This module never parses TypeScript. The element API is read straight out
 * of each package's CEM (see `./cem.ts`); composition is flattened by merging
 * every `element-base` mixin's CEM (referenced by `mixins[].package`) into
 * the consuming element's API.
 */

// --- PACKAGE_METAS Object ------------------------------------------------------

export type PackageMeta = {
  package?: PackageJson;
  demos: Record<string, string>;
  cssFiles: string[];
  cem?: Cem;
  readme?: string;
};

interface PackageJsonExports {
  [key: string]:
    | string
    | { import?: string; require?: string; types?: string; default?: string };
}

type PackageJson = {
  name: string;
  version: string;
  description?: string;
  peerDependencies?: Record<string, string>;
  excom?: { packageType?: string; documented?: boolean };
  exports?: PackageJsonExports;
};

const PKG_RE = /node_modules\/@excom-dev\/([^/]+)\//;
const pkgOf = (p: string): string | undefined => PKG_RE.exec(p)?.[1];
const fileNameOf = (p: string): string => p.split("/").pop()!;
const newMeta = (): PackageMeta => ({ demos: {}, cssFiles: [] });

type Mutation = readonly [pkg: string, mutate: (m: PackageMeta) => void];

const mutationsFromGlob = <V>(
  glob: Record<string, V>,
  project: (path: string, value: V) => Mutation | null,
): Mutation[] =>
  Object.entries(glob).flatMap(([path, value]) => {
    const m = project(path, value);
    return m ? [m] : [];
  });

export const PACKAGE_METAS: Record<string, PackageMeta> = Object.fromEntries(
  Object.entries(
    [
      ...mutationsFromGlob(
        import.meta.glob(
          "../../node_modules/@excom-dev/*/support/demos/*.html",
          {
            query: "?raw",
            import: "default",
            eager: true,
          },
        ) as Record<string, string>,
        (path, html) => {
          const pkg = pkgOf(path);
          const name = fileNameOf(path).replace(/\.html$/, "");
          return pkg && name !== "index"
            ? [pkg, (m) => void (m.demos[name] = html)]
            : null;
        },
      ),
      ...mutationsFromGlob(
        import.meta.glob(
          "../../node_modules/@excom-dev/*/support/docs/README.md",
          {
            query: "?raw",
            import: "default",
            eager: true,
          },
        ) as Record<string, string>,
        (path, md) => {
          const pkg = pkgOf(path);
          return pkg ? [pkg, (m) => void (m.readme = md)] : null;
        },
      ),
      ...mutationsFromGlob(
        import.meta.glob(
          "../../node_modules/@excom-dev/*/support/custom-elements.json",
          { eager: true },
        ) as Record<string, { default: Cem }>,
        (path, mod) => {
          const pkg = pkgOf(path);
          return pkg ? [pkg, (m) => void (m.cem = mod.default)] : null;
        },
      ),
      ...mutationsFromGlob(
        import.meta.glob("../../node_modules/@excom-dev/*/package.json", {
          eager: true,
        }) as Record<string, { default: PackageJson }>,
        (path, mod) => {
          const pkg = pkgOf(path);
          return pkg ? [pkg, (m) => void (m.package = mod.default)] : null;
        },
      ),
      ...mutationsFromGlob(
        // Lazy glob — keys only. We never want to actually inline these CSS files
        // into the docs bundle; we only need to know which packages ship one so the
        // rendered "@import …" line can be conditionally shown.
        import.meta.glob("../../node_modules/@excom-dev/*/*.css"),
        (path) => {
          const pkg = pkgOf(path);
          return pkg ? [pkg, (m) => m.cssFiles.push(fileNameOf(path))] : null;
        },
      ),
    ].reduce<Record<string, PackageMeta>>((acc, [pkg, mutate]) => {
      mutate((acc[pkg] ??= newMeta()));
      return acc;
    }, {}),
  ).filter(([, { package: pkgJson }]) => {
    // Keep only packages that have opted into documentation: their
    // `package.json` must carry an `excom.*` block, and that block must
    // not set `documented: false`.
    const excom = pkgJson?.excom;
    return excom && excom.documented !== false;
  }),
);

window.PACKAGE_METAS = PACKAGE_METAS;

/**
 * Resolves a `mixins[].package` reference (e.g. `@excom-dev/listenable-element`)
 * to the CEM of an `element-base` package. Non-base packages — even if they
 * happen to declare a mixin — are skipped so that only the intentional
 * composition base layers contribute to the flattened element API.
 */
const cemForMixinRef = (ref: string): Cem | undefined => {
  const meta = PACKAGE_METAS[ref.replace(/^@excom-dev\//, "")];
  return meta?.package?.excom?.packageType === "element-base"
    ? meta.cem
    : undefined;
};

// --- Public API ---------------------------------------------------------

export const getPackagesByType = (type: string) =>
  Object.keys(PACKAGE_METAS)
    .filter((pkg) => PACKAGE_METAS[pkg].package?.excom?.packageType === type)
    .sort();

export const getAllRoutes = (): string[] => Object.keys(PACKAGE_METAS).sort();

export const getPackageFromUrl = () => {
  const url = new URL(window.location.href);
  return url.pathname.split("/").pop();
};

export const getElementApis = (pkg: string): ElementApi[] =>
  flattenCem(PACKAGE_METAS[pkg]?.cem, cemForMixinRef);

export const getPackageMeta = (pkg: string): PackageMeta | undefined =>
  PACKAGE_METAS[pkg];

export const getDemoSource = (
  pkgName: string,
  demoName: string,
): string | undefined => PACKAGE_METAS[pkgName]?.demos[demoName];
/**
 * Per-package install metadata derived purely from package.json + the
 * presence of a `<shortname>.css` file at the package root. Mirrors the
 * fields rendered into each package's distributable Markdown by
 * `heft-rig/scripts/build-docs.mjs` so the live doc-site and the on-disk
 * README stay in lockstep.
 */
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

export const getInstallation = (pkg: string): Installation | undefined => {
  const meta = PACKAGE_METAS[pkg];
  if (!meta?.package) return undefined;
  return buildInstallation(meta.package, meta.cssFiles);
};

function buildInstallation(
  pkgJson: PackageJson,
  cssFiles: string[],
): Installation {
  const { name, version, description } = pkgJson;
  const shortName = name.replace(/^@[^/]+\//, "");
  const packageType = pkgJson.excom?.packageType;
  const isElement = packageType === "nucleus-element";
  const cssCandidate = `index.css`;
  const hasCss = cssFiles.includes(cssCandidate);
  return {
    name,
    shortName,
    version,
    description,
    packageType,
    cdn: isElement
      ? `<script type="module" src="https://unpkg.com/${name}@${version}"></script>\n<link rel="stylesheet" href="https://unpkg.com/${name}@${version}">`
      : undefined,
    install: {
      npm: `npm install ${name}`,
    },
    imports: {
      js: isElement
        ? `import "${name}";`
        : `import { /* … */ } from "${name}";`,
      css: hasCss ? `@import "${name}";` : undefined,
      html: isElement
        ? `<!-- import path to \`node_modules\` will depend on your build setup -->\n<script type="module" src="/node_modules/${name}"></script>\n<link rel="stylesheet" href="/node_modules/${name}">`
        : undefined,
    },
    peerDependencies: Object.entries(pkgJson.peerDependencies ?? {}).map(
      ([n, v]) => ({ name: n, version: v }),
    ),
  };
}

export const getExportedFiles = (pkg: string): PackageJsonExports => {
  // exportedFiles will be empty in dev site, run build then apply-exports. Make sure to clean it up afterwards.
  return Object.fromEntries(
    Object.entries(PACKAGE_METAS[pkg]?.package?.exports ?? {})
      // filter out ./dist/ aliases
      .filter(([k]) => !k.startsWith("./dist/"))
      .map(([k, v]) => [k, typeof v === "string" ? { default: v } : v]),
    // .toSorted((a, b) => a[0].localeCompare(b[0])),
  );
};

// recursively iterates through all objects and
// 1. and escapes HTML entities
// 2. converts triple backticks (like ```json) to <pre> tags (with language as data-language attribute)
// 3. converts single backticks to <code> tags
export const convertJsonMdToHtml = (
  json: Record<any, any>,
): Record<any, any> => {
  for (const key in json) {
    if (typeof json[key] === "string") {
      json[key] = escapeHtml(json[key]);
      json[key] = json[key].replace(/`([^`]+)`/g, "<code>$1</code>");
    } else if (typeof json[key] === "object") {
      json[key] = convertJsonMdToHtml(json[key]);
    }
  }
  return json;
};

function escapeHtml(s?: string): string {
  return s
    ? s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    : "";
}
export function unescapeHtml(s?: string): string {
  return s
    ? s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    : "";
}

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
    // Fenced blocks → inert <template> so raw HTML samples don't render,
    // then the [data-language] Quark rule highlights via renderLang().
    code({ text, lang }) {
      const language = (lang ?? "").split(/\s+/)[0] ?? "";
      return `<include-content data-language="${escapeHtml(language)}"><template>${escapeHtml(text)}</template></include-content>\n`;
    },
  },
});

export function renderMarkdown(md: string): string {
  return md ? marked.parse(md, { async: false }) : "";
}

export function getDemoRef() {
  return (
    document.querySelector(
      "include-content:has([aria-label='demo'])",
    ) as HTMLElement
  )?.dataset.demoRef;
}

const highlighter = await createHighlighter({
  themes: ["github-dark"],
  langs: ["html", "javascript", "typescript", "css", "bash", "text"],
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
  css: "css",
  bash: "bash",
  txt: "text",
  text: "text",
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
  { includeCopyButton = false }: { includeCopyButton?: boolean } = {},
) => {
  if (!val) return "";
  const shikiLang = SHIKI_LANG[lang] ?? lang;
  let html = highlighter.codeToHtml(val.replace(/\r\n?/g, "\n"), {
    lang: shikiLang,
    theme: "github-dark",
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
  const template = demoRoot.querySelector("[aria-label='preview'] template");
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
    e.target[isCodeText ? "textContent" : "innerHTML"],
  );
}

export const resetDemo = (src: string) => (e) => {
  const demoRoot = e.target.closest(".live-demo");
  const textarea = demoRoot.querySelector("textarea");
  textarea.value = src;
  textarea.dispatchEvent(new Event("input", { bubbles: true }));
};

export const buildGitHubLink = (packageName: string, demoName?: string): string => {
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

export const addLengths = (a: any, b: any): string => {
  return "(" + (parseInt(a?.length ?? "0") + parseInt(b?.length ?? "0")) + ")";
};

export const pickDefault = (item: any): string => {
  return item.type === "boolean" ? "false" : (item.default ?? "null");
};

export const setDemoId = (packageName: string, demoRef: string): string => {
  return `demo-${packageName}-${demoRef}`;
};