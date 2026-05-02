import { marked } from "https://cdn.jsdelivr.net/npm/marked/lib/marked.esm.js";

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
 * of each package's CEM; composition is flattened by merging every mixin's
 * CEM (referenced by `mixins[].package`) into the consuming element's API.
 * Inherited entries carry `inheritedFrom` so the rendered table can label
 * them.
 */

// @ts-ignore vite
const demoGlob = import.meta.glob(
  "../../node_modules/@excom-dev/*/support/demos/*.html",
  { query: "?raw", import: "default", eager: true },
) as Record<string, string>;

// @ts-ignore vite
const readmeGlob = import.meta.glob(
  "../../node_modules/@excom-dev/*/support/docs/README.md",
  { query: "?raw", import: "default", eager: true },
) as Record<string, string>;

// @ts-ignore vite
const cemGlob = import.meta.glob(
  "../../node_modules/@excom-dev/*/support/custom-elements.json",
  { eager: true },
) as Record<string, { default: Cem }>;

// @ts-ignore vite
const pkgJsonGlob = import.meta.glob(
  "../../node_modules/@excom-dev/*/package.json",
  { eager: true },
) as Record<string, { default: PackageJson }>;

// Lazy glob — keys only. We never want to actually inline these CSS files
// into the docs bundle; we only need to know which packages ship one so the
// rendered "@import …" line can be conditionally shown.
// @ts-ignore vite
const cssFileGlob = import.meta.glob(
  "../../node_modules/@excom-dev/*/*.css",
);

const PKG_RE = /node_modules\/@excom-dev\/([^/]+)\//;

const packageOf = (filePath: string): string | null =>
  PKG_RE.exec(filePath)?.[1] ?? null;

const demos: Record<string, string> = {};
const readmes: Record<string, string> = {};
const cems: Record<string, Cem> = {};
const pkgJsons: Record<string, PackageJson> = {};
const cssFilesByPkg: Record<string, Set<string>> = {};

for (const [path, html] of Object.entries(demoGlob)) {
  const pkg = packageOf(path);
  if (!pkg) continue;
  const name = path
    .split("/")
    .pop()!
    .replace(/\.html$/, "");
  if (name === "index") continue;
  demos[`${pkg}/${name}`] = html;
}

for (const [path, md] of Object.entries(readmeGlob)) {
  const pkg = packageOf(path);
  if (pkg) readmes[pkg] = md;
}

for (const [path, mod] of Object.entries(cemGlob)) {
  const pkg = packageOf(path);
  if (pkg) cems[pkg] = mod.default;
}

for (const [path, mod] of Object.entries(pkgJsonGlob)) {
  const pkg = packageOf(path);
  if (pkg) pkgJsons[pkg] = mod.default;
}

for (const path of Object.keys(cssFileGlob)) {
  const pkg = packageOf(path);
  if (!pkg) continue;
  const file = path.split("/").pop()!;
  (cssFilesByPkg[pkg] ??= new Set()).add(file);
}

// Mixin CEMs are keyed by their `@excom-dev/<pkg>` package name so that
// `mixins[].package` references resolve directly.
const mixinCems: Record<string, Cem> = {};
for (const [pkg, cem] of Object.entries(cems)) {
  const decl = firstDeclaration(cem);
  if (decl?.kind === "mixin") mixinCems[`@excom-dev/${pkg}`] = cem;
}

const packages = Array.from(
  new Set([
    ...Object.keys(readmes),
    ...Object.keys(demos).map((k) => k.split("/")[0]),
    ...Object.keys(cems),
  ]),
).sort();

export const getPackageList = () => ({
  libraries: packages.filter((pkg) => !cems[pkg]),
  elements: packages.filter((pkg) => cems[pkg]),
});

export const getAllRoutes = () => packages;

export const getPackageFromUrl = () => {
  const url = new URL(window.location.href);
  return url.pathname.split("/").pop();
};

export const getDemoSource = (key: string): string | undefined => demos[key];

export const getElementApis = (pkg: string): ElementApi[] => {
  const cem = cems[pkg];
  return allDeclarations(cem).map(toFlatApi);
};

export const getMarkdown = (packageName: string): string => {
  return readmes[packageName];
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
  const pkgJson = pkgJsons[pkg];
  if (!pkgJson) return undefined;
  return buildInstallation(pkgJson, cssFilesByPkg[pkg]);
};

function buildInstallation(
  pkgJson: PackageJson,
  cssFiles: Set<string> | undefined,
): Installation {
  const { name, version, description } = pkgJson;
  const shortName = name.replace(/^@[^/]+\//, "");
  const packageType = pkgJson.excom?.packageType;
  const isElement = packageType === "nucleus-element";
  const cssCandidate = `${shortName}.css`;
  const hasCss = cssFiles?.has(cssCandidate) ?? false;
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

// --- Types --------------------------------------------------------------

/**
 * Flattened, render-friendly view of a CEM declaration. Composition is
 * resolved: entries contributed by mixins carry `inheritedFrom` set to the
 * contributing package identifier (e.g. `@excom-dev/listenable-element`).
 *
 * Attributes are pre-partitioned into `options` (writeable inputs) and
 * `state` (read-only outputs) by looking each attribute's `fieldName` up
 * in the merged `members[]` array.
 */
export type ElementApi = {
  tag?: string;
  summary?: string;
  kind: "class" | "mixin";
  options: AttributeEntry[];
  state: AttributeEntry[];
  events: ApiEntry[];
  slots: ApiEntry[];
  cssProperties: ApiEntry[];
  listens: ApiEntry[];
  defaultActions: ApiEntry[];
  expectedChildren: ApiEntry<{
    relationship: "child" | "descendant";
    selector: string;
    required: boolean;
  }>[];
};

type AttributeEntry = ApiEntry<{ type?: string }>;

type ApiEntry<Extra = unknown> = {
  name: string;
  description: string;
  fieldName?: string;
  inheritedFrom?: string;
} & Extra;

type Cem = {
  schemaVersion?: string;
  modules?: {
    declarations?: CemDeclaration[];
  }[];
};

type PackageJson = {
  name: string;
  version: string;
  description?: string;
  peerDependencies?: Record<string, string>;
  excom?: { packageType?: string };
};

type CemDeclaration = {
  kind: "class" | "mixin";
  name: string;
  tagName?: string;
  customElement?: boolean;
  summary?: string;
  description?: string;
  attributes?: {
    name: string;
    type?: { text?: string };
    description?: string;
    fieldName?: string;
  }[];
  members?: {
    kind: string;
    name: string;
    readonly?: boolean;
  }[];
  events?: { name: string; description?: string }[];
  slots?: { name: string; description?: string }[];
  cssProperties?: { name: string; description?: string }[];
  mixins?: { name: string; package?: string }[];
  _nucleus?: {
    listens?: { name: string; description?: string }[];
    defaultActions?: { name: string; description?: string }[];
    expectedChildren?: {
      relationship: "child" | "descendant";
      selector: string;
      required: boolean;
      description?: string;
    }[];
  };
};

// --- Flattening ---------------------------------------------------------

function firstDeclaration(cem: Cem | undefined): CemDeclaration | undefined {
  return cem?.modules?.[0]?.declarations?.[0];
}

function allDeclarations(cem: Cem | undefined): CemDeclaration[] {
  const out: CemDeclaration[] = [];
  for (const mod of cem?.modules ?? []) {
    for (const d of mod.declarations ?? []) out.push(d);
  }
  return out;
}

function toFlatApi(decl: CemDeclaration): ElementApi {
  const api = blankApi(decl);
  mergeFromDeclaration(api, decl);
  for (const ref of decl.mixins ?? []) {
    if (!ref.package) continue;
    const mixin = firstDeclaration(mixinCems[ref.package]);
    if (!mixin) continue;
    // The mixin itself may declare further mixins — walk them too.
    mergeTransitive(api, mixin, ref.package, new Set([ref.package]));
  }
  return api;
}

function blankApi(decl: CemDeclaration): ElementApi {
  return {
    tag: decl.tagName,
    summary: decl.summary,
    kind: decl.kind,
    options: [],
    state: [],
    events: [],
    slots: [],
    cssProperties: [],
    listens: [],
    defaultActions: [],
    expectedChildren: [],
  };
}

function mergeFromDeclaration(api: ElementApi, decl: CemDeclaration) {
  const readonlyByField = new Map<string, boolean>();
  for (const m of decl.members ?? []) {
    if (m.kind === "field") readonlyByField.set(m.name, !!m.readonly);
  }
  for (const a of decl.attributes ?? []) {
    const ro = a.fieldName ? readonlyByField.get(a.fieldName) : false;
    const entry: AttributeEntry = {
      name: a.name,
      type: a.type?.text,
      description: a.description ?? "",
      fieldName: a.fieldName,
    };
    (ro ? api.state : api.options).push(entry);
  }
  for (const e of decl.events ?? []) {
    api.events.push({ name: e.name, description: e.description ?? "" });
  }
  for (const s of decl.slots ?? []) {
    api.slots.push({ name: s.name, description: s.description ?? "" });
  }
  for (const c of decl.cssProperties ?? []) {
    api.cssProperties.push({ name: c.name, description: c.description ?? "" });
  }
  for (const l of decl._nucleus?.listens ?? []) {
    api.listens.push({ name: l.name, description: l.description ?? "" });
  }
  for (const d of decl._nucleus?.defaultActions ?? []) {
    api.defaultActions.push({ name: d.name, description: d.description ?? "" });
  }
  for (const ld of decl._nucleus?.expectedChildren ?? []) {
    api.expectedChildren.push({
      name: `${ld.relationship}:${ld.selector}`,
      relationship: ld.relationship,
      selector: ld.selector,
      required: ld.required,
      description: ld.description ?? "",
    });
  }
}

function mergeTransitive(
  api: ElementApi,
  decl: CemDeclaration,
  fromPackage: string,
  seen: Set<string>,
) {
  const before = snapshot(api);
  mergeFromDeclaration(api, decl);
  tagInherited(api, before, fromPackage);

  for (const ref of decl.mixins ?? []) {
    if (!ref.package || seen.has(ref.package)) continue;
    const next = new Set(seen).add(ref.package);
    const nested = firstDeclaration(mixinCems[ref.package]);
    if (!nested) continue;
    mergeTransitive(api, nested, ref.package, next);
  }
}

const COUNTED_KEYS = [
  "options",
  "state",
  "events",
  "slots",
  "cssProperties",
  "listens",
  "defaultActions",
  "expectedChildren",
] as const;

function snapshot(api: ElementApi): Record<string, number> {
  const out: Record<string, number> = {};
  for (const key of COUNTED_KEYS) out[key] = api[key].length;
  return out;
}

function tagInherited(
  api: ElementApi,
  before: Record<string, number>,
  fromPackage: string,
) {
  for (const key of COUNTED_KEYS) {
    const arr = api[key] as ApiEntry[];
    for (let i = before[key]; i < arr.length; i++) {
      if (!arr[i].inheritedFrom) arr[i].inheritedFrom = fromPackage;
    }
  }
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function renderMarkdown(md: string): string {
  return marked.parse(md);
}
