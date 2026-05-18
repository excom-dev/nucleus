import { marked } from "marked";
import { createHighlighter } from "shiki";
import { prettify } from "htmlfy";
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

type PackageJson = {
  name: string;
  version: string;
  description?: string;
  peerDependencies?: Record<string, string>;
  excom?: { packageType?: string; documented?: boolean };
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
  Object.keys(PACKAGE_METAS).filter(
    (pkg) => PACKAGE_METAS[pkg].package?.excom?.packageType === type,
  );

export const getAllRoutes = (): string[] => Object.keys(PACKAGE_METAS).sort();

export const getPackageFromUrl = () => {
  const url = new URL(window.location.href);
  return url.pathname.split("/").pop();
};

export const getElementApis = (pkg: string): ElementApi[] =>
  flattenCem(PACKAGE_METAS[pkg]?.cem, cemForMixinRef);

export const getMarkdown = (pkg: string): string | undefined =>
  PACKAGE_METAS[pkg]?.readme;

export const getDemoSource = (path: string): string | undefined => {
  // path is like "@excom-dev/super-input/support/demos/basic.html"
  const pathParts = path.split("/");
  const pkg = pathParts[1];
  const name = pathParts.slice(-1)[0].replace(/\.html$/, "");
  return PACKAGE_METAS[pkg]?.demos[name];
};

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
  install: { npm: string; pnpm: string; yarn: string };
  imports: { js: string; css?: string };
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
  const cssCandidate = `${shortName}.css`;
  const hasCss = cssFiles.includes(cssCandidate);
  return {
    name,
    shortName,
    version,
    description,
    packageType,
    install: {
      npm: `npm install ${name}`,
      pnpm: `pnpm add ${name}`,
      yarn: `yarn add ${name}`,
    },
    imports: {
      js: isElement
        ? `import "${name}";`
        : `import { /* … */ } from "${name}";`,
      css: hasCss ? `@import "${name}/${cssCandidate}";` : undefined,
    },
    peerDependencies: Object.entries(pkgJson.peerDependencies ?? {}).map(
      ([n, v]) => ({ name: n, version: v }),
    ),
  };
}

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
      json[key] = json[key].replace(
        /```([\s\S]*?)```/g,
        '<pre data-language="$1">$2</pre>',
      );
      json[key] = json[key].replace(/`([^`]+)`/g, "<code>$1</code>");
    } else if (typeof json[key] === "object") {
      json[key] = convertJsonMdToHtml(json[key]);
    }
  }
  return json;
};

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function renderMarkdown(md: string): string {
  return marked.parse(md, { async: false });
}

export function getDemoRef() {
  return (
    document.querySelector(
      "include-content:has([aria-label='demo'])",
    ) as HTMLElement
  )?.dataset.demoRef;
}

const HIGHLIGHTERS = {
  html: await createHighlighter({
    themes: ["github-dark"],
    langs: ["html"],
  }),
  javascript: await createHighlighter({
    themes: ["github-dark"],
    langs: ["javascript"],
  }),
  css: await createHighlighter({
    themes: ["github-dark"],
    langs: ["css"],
  }),
};

export const renderLang = (val: string, lang: string) =>
  HIGHLIGHTERS[lang].codeToHtml(val, {
    lang,
    theme: "github-dark",
  });

export function renderPre(e) {
  const target = e.detail?.target || e.target;
  e.target.parentElement.querySelector("[data-highlight]").innerHTML =
    renderLang(formatCode(target.value ?? target.innerHTML), "html");
}

export function updateTemplate(e) {
  const demoRoot = this.closest(".live-demo");
  const template = demoRoot.querySelector("[aria-label='preview'] template");
  template.innerHTML = e.target.value;
}

export function formatCode(s: string): string {
  return prettify(s.replace(/\n+$/, ""), {
    tag_wrap: 80,
    content_wrap: 100,
    ignore: ["style", "script", `quark-sheet`],
  });
}

export function copySource(e) {
  const template = e.target
    .closest(".live-demo")
    .querySelector("[aria-label='preview'] template");
  navigator.clipboard.writeText(template.innerHTML);
}

export const resetDemo = (src: string) => (e) => {
  const demoRoot = e.target.closest(".live-demo");
  const textarea = demoRoot.querySelector("textarea");
  textarea.value = src;
  textarea.dispatchEvent(new Event("input", { bubbles: true }));
};

export const buildGitHubLink = (demoRef: string) => {
  const demoFile = demoRef.split("@excom-dev/")[1];
  return `https://github.com/excom-dev/monorepo/tree/main/packages/${demoFile}`;
};
