#!/usr/bin/env node
/**
 * Rig entry for `rush build:docs` / `pnpm build:docs`. Runs from a
 * package's root and renders one AI-consumable Markdown file per element
 * declared in the package's CEM, into `support/dist-docs/<element>.md`.
 *
 * Inputs (all optional except the CEM):
 *   - `support/custom-elements.json`             - this package's CEM
 *                                                  (emitted by build:package-metas)
 *   - `node_modules/@<scope>/<pkg>/support/
 *      custom-elements.json`                     - upstream packages'
 *                                                  CEMs, looked up via
 *                                                  `mixins[].package` to
 *                                                  flatten composition
 *   - `support/docs/README.md`                   - prose documentation
 *                                                  (attached to the
 *                                                  primary element only).
 *                                                  Acts as the document
 *                                                  skeleton: placeholders
 *                                                  are expanded in place
 *                                                  so the built Markdown
 *                                                  mirrors the docs site.
 *   - `support/demos/*.html` (excluding index)   - runnable snippets
 *                                                  (attached to the
 *                                                  primary element only)
 *
 * README placeholders (same markers the docs site resolves):
 *   - `<include-content data-demo="NAME">`       → fenced HTML demo source
 *   - `<live-demo src="pkg/NAME">`               → fenced HTML demo source
 *   - `template-ref="/views/install-section.html"` → install/import block
 *   - `template-ref="/views/api-reference.html"` → CEM API tables
 *
 * Output filenames:
 *   - For class elements: the element's tag name, e.g. `spa-a.md`.
 *   - For mixins (no tagName): kebab-case of the declaration name, e.g.
 *     `listenable-element.md` for `ListenableElement`.
 *
 * The "primary" element is the one whose output filename matches the
 * package's shortname (e.g. `spa-route.md` in the `spa-route` package).
 * Falls back to the first declaration if nothing matches. Only the
 * primary file carries the package-level README and demos so multi-
 * element packages don't duplicate that content.
 *
 * Composition is flattened at render time: any attribute / event / slot
 * declared on a referenced mixin is folded into the rendered API table
 * with an `Inherited from` column pointing back at the source package.
 *
 * Packages without a CEM are skipped silently so the Rush bulk phase
 * stays runnable against every project (e.g. generic libraries).
 */
import { readFile, readdir, mkdir, writeFile, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { realpath } from "node:fs/promises";

export async function buildDocs(packageRoot = process.cwd()) {
  const pkg = JSON.parse(
    await readFile(path.resolve(packageRoot, "package.json"), "utf8"),
  );
  const shortName = pkg.name.replace(/^@[^/]+\//, "");

  const cem = await readJson(
    path.resolve(packageRoot, "support/custom-elements.json"),
  );
  if (!cem) return;

  const decls = allDeclarations(cem);
  if (!decls.length) return;

  const flats = [];
  for (const decl of decls) {
    flats.push(await flattenDeclaration(decl, packageRoot));
  }

  const readme = await readIfExists(
    path.resolve(packageRoot, "support/docs/README.md"),
  );
  const demos = await readDemos(path.resolve(packageRoot, "support/demos"));
  const installation = buildInstallation(pkg, packageRoot);

  const named = flats.map((decl) => ({
    decl,
    fileName: elementFileName(decl),
  }));
  const primaryIdx = pickPrimaryIndex(named, shortName);

  const outDir = path.resolve(packageRoot, "support/dist-docs");
  // Re-create from scratch every run so renamed/removed elements don't
  // leave stale files behind in the committed `support/dist-docs/` folder.
  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });

  for (let i = 0; i < named.length; i++) {
    const { decl, fileName } = named[i];
    const isPrimary = i === primaryIdx;
    const md = renderElementMarkdown({
      decl,
      readme: isPrimary ? readme : undefined,
      demos: isPrimary ? demos : [],
      installation: isPrimary ? installation : undefined,
    });
    await writeFile(path.resolve(outDir, `${fileName}.md`), md, "utf8");
  }
}

/**
 * Mirror of `getInstallation()` in the docs-site's `import-files.ts` so the
 * live portal and the on-disk Markdown agree about what to print. Pure
 * function over package.json + the package root (for the CSS-presence
 * check).
 */
function buildInstallation(pkg, packageRoot) {
  const name = pkg.name;
  const shortName = name.replace(/^@[^/]+\//, "");
  const cssCandidate = `${shortName}.css`;
  const hasCss = existsSync(path.resolve(packageRoot, cssCandidate));
  const isElement = pkg.excom?.packageType === "nucleus-element";
  return {
    name,
    shortName,
    version: pkg.version,
    description: pkg.description,
    packageType: pkg.excom?.packageType,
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
    peerDependencies: Object.entries(pkg.peerDependencies ?? {}).map(
      ([n, v]) => ({ name: n, version: v }),
    ),
  };
}

function elementFileName(decl) {
  if (decl.tagName) return decl.tagName;
  return camelToKebab(decl.name);
}

function pickPrimaryIndex(named, shortName) {
  const idx = named.findIndex((n) => n.fileName === shortName);
  return idx >= 0 ? idx : 0;
}

function camelToKebab(s) {
  return s
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1-$2")
    .toLowerCase();
}

async function isMain() {
  if (!process.argv[1]) return false;
  try {
    const resolvedArg = path.resolve(process.cwd(), process.argv[1]);
    const thisFile = fileURLToPath(import.meta.url);
    const [argReal, fileReal] = await Promise.all([
      realpath(resolvedArg),
      realpath(thisFile),
    ]);
    return argReal === fileReal;
  } catch {
    return false;
  }
}

if (await isMain()) {
  await buildDocs();
}

// --- I/O helpers --------------------------------------------------------

async function readIfExists(p) {
  try {
    return await readFile(p, "utf8");
  } catch {
    return undefined;
  }
}

async function readJson(p) {
  const raw = await readIfExists(p);
  if (!raw) return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

async function readDemos(dir) {
  if (!existsSync(dir)) return [];
  const files = await readdir(dir);
  const demos = [];
  for (const f of files) {
    if (!f.endsWith(".html") || f === "index.html") continue;
    const source = await readFile(path.join(dir, f), "utf8");
    demos.push({ name: f.replace(/\.html$/, ""), source: source.trim() });
  }
  return demos.sort((a, b) => a.name.localeCompare(b.name));
}

// --- Composition flattening --------------------------------------------

function allDeclarations(cem) {
  const out = [];
  for (const mod of cem?.modules ?? []) {
    for (const decl of mod.declarations ?? []) out.push(decl);
  }
  return out;
}

function firstDeclaration(cem) {
  return cem?.modules?.[0]?.declarations?.[0];
}

/**
 * Walks `decl.mixins` recursively, resolving each `{ name, package }` ref
 * by reading the referenced package's `dist-docs/custom-elements.json`
 * from `node_modules`. Anything we can't resolve is treated as opaque.
 *
 * Inherited entries are tagged with `inheritedFrom` set to the immediate
 * package they came from (transitive ancestors collapse to the nearest
 * ancestor that re-exposed the entry).
 */
async function flattenDeclaration(decl, packageRoot, seen = new Set()) {
  const out = {
    name: decl.name,
    tagName: decl.tagName,
    kind: decl.kind,
    customElement: decl.customElement,
    summary: decl.summary,
    description: decl.description,
    attributes: [...(decl.attributes ?? [])],
    members: [...(decl.members ?? [])],
    events: [...(decl.events ?? [])],
    slots: [...(decl.slots ?? [])],
    cssProperties: [...(decl.cssProperties ?? [])],
    _nucleus: {
      listens: [...(decl._nucleus?.listens ?? [])],
      defaultActions: [...(decl._nucleus?.defaultActions ?? [])],
      expectedChildren: [...(decl._nucleus?.expectedChildren ?? [])],
      cssClasses: [...(decl._nucleus?.cssClasses ?? [])],
      cssAliases: [...(decl._nucleus?.cssAliases ?? [])],
    },
  };

  for (const ref of decl.mixins ?? []) {
    if (!ref.package || seen.has(ref.package)) continue;
    const next = new Set(seen).add(ref.package);
    const mixinCemPath = path.resolve(
      packageRoot,
      "node_modules",
      ref.package,
      "support/custom-elements.json",
    );
    const mixinCem = await readJson(mixinCemPath);
    const mixinDecl = firstDeclaration(mixinCem);
    if (!mixinDecl) continue;
    const mixinFlat = await flattenDeclaration(mixinDecl, packageRoot, next);
    mergeInherited(out, mixinFlat, ref.package);
  }
  applyTagPlaceholders(out);
  return out;
}

/** Replace `{tag}` in event / listens / default-action names with the real tag. */
function applyTagPlaceholders(decl) {
  const tag = decl.tagName && decl.tagName !== "noop-tag" ? decl.tagName : undefined;
  if (!tag) return;
  const rewrite = (entry) => ({
    ...entry,
    name: String(entry.name ?? "").replaceAll("{tag}", tag),
    description: entry.description
      ? String(entry.description).replaceAll("{tag}", tag)
      : entry.description,
  });
  decl.events = (decl.events ?? []).map(rewrite);
  decl._nucleus.listens = (decl._nucleus.listens ?? []).map(rewrite);
  decl._nucleus.defaultActions = (decl._nucleus.defaultActions ?? []).map(rewrite);
}

function mergeInherited(target, source, fromPackage) {
  const tag = (entry) => ({ ...entry, inheritedFrom: fromPackage });
  for (const key of ["attributes", "members", "events", "slots", "cssProperties"]) {
    for (const entry of source[key]) {
      if (!target[key].some((e) => e.name === entry.name)) {
        target[key].push(tag(entry));
      }
    }
  }
  for (const key of ["listens", "defaultActions", "cssClasses", "cssAliases"]) {
    for (const entry of source._nucleus[key] ?? []) {
      if (!target._nucleus[key].some((e) => e.name === entry.name)) {
        target._nucleus[key].push(tag(entry));
      }
    }
  }
  for (const entry of source._nucleus.expectedChildren) {
    if (
      !target._nucleus.expectedChildren.some(
        (e) =>
          e.relationship === entry.relationship && e.selector === entry.selector,
      )
    ) {
      target._nucleus.expectedChildren.push(tag(entry));
    }
  }
}

// --- Markdown rendering -------------------------------------------------

function renderElementMarkdown({ decl, readme, demos, installation }) {
  const demoList = demos ?? [];

  // Prefer the package README as the document skeleton (same structure the
  // docs site renders). Placeholders expand in place; install / API / demos
  // that were never referenced are appended so packages that haven't
  // adopted the include markers still get a complete AI-facing doc.
  if (readme) {
    const { markdown, usedInstall, usedApi, usedDemos } = expandReadmeIncludes(
      readme,
      { decl, demos: demoList, installation },
    );
    const lines = [markdown.trim(), ""];
    if (!usedInstall && installation) {
      renderInstallationSection(lines, installation);
    }
    if (!usedApi) {
      renderDeclSections(lines, decl, { headingLevel: 2 });
    }
    const unusedDemos = demoList.filter((d) => !usedDemos.has(d.name));
    if (unusedDemos.length) {
      lines.push("## Demo sources", "");
      for (const d of unusedDemos) {
        lines.push(`### ${d.name}`, "", "```html", d.source, "```", "");
      }
    }
    return lines.join("\n");
  }

  const lines = [];
  const title = decl.tagName ? `\`<${decl.tagName}>\`` : decl.name;
  lines.push(`# ${title}`, "");
  if (decl.summary) lines.push(`> ${decl.summary}`, "");
  if (decl.tagName) lines.push(`**Tag:** \`<${decl.tagName}>\``, "");
  if (decl.kind === "mixin") {
    lines.push(
      `**Kind:** Nucleus mixin (composition base — not a registered element).`,
      "",
    );
  }
  if (installation) {
    renderInstallationSection(lines, installation);
  }
  renderDeclSections(lines, decl, { headingLevel: 2 });
  if (demoList.length) {
    lines.push("## Demo sources", "");
    for (const d of demoList) {
      lines.push(`### ${d.name}`, "", "```html", d.source, "```", "");
    }
  }
  return lines.join("\n");
}

/**
 * Expands docs-site include markers inside a README into Markdown so the
 * built file mirrors what the portal shows after Quark resolves them.
 */
function expandReadmeIncludes(readme, { decl, demos, installation }) {
  const demosByName = new Map(demos.map((d) => [d.name, d]));
  const usedDemos = new Set();
  let usedInstall = false;
  let usedApi = false;

  const replaceTag = (full, tagName, attrs) => {
    const demoName =
      getAttr(attrs, "data-demo") ??
      (tagName === "live-demo" ? demoNameFromSrc(getAttr(attrs, "src")) : undefined);
    if (demoName) {
      const demo = demosByName.get(demoName);
      if (!demo) return full;
      usedDemos.add(demoName);
      return `\n\`\`\`html\n${demo.source}\n\`\`\`\n`;
    }

    const templateRef = getAttr(attrs, "template-ref") ?? "";
    if (templateRef.includes("install-section")) {
      usedInstall = true;
      if (!installation) return "";
      const lines = [];
      renderInstallationBody(lines, installation);
      return `\n${lines.join("\n")}\n`;
    }
    if (templateRef.includes("api-reference")) {
      usedApi = true;
      const lines = [];
      // Nested under the README's `### API Reference` heading.
      renderDeclSections(lines, decl, {
        headingLevel: 3,
        skipOuterHeading: true,
      });
      return lines.length ? `\n${lines.join("\n")}\n` : "";
    }

    // Unknown include — leave the marker so it's obvious in review.
    return full;
  };

  // Only empty placeholder tags (`<include-content …></include-content>` /
  // `<live-demo …></live-demo>` / self-closing). Requiring an empty body
  // avoids matching inline code like `` `<include-content>` `` in prose,
  // which would otherwise swallow the next real `</include-content>`.
  const markdown = readme
    .replace(
      /<(include-content|live-demo)\b([^>]*)\/>/gi,
      (full, tagName, attrs) => replaceTag(full, tagName.toLowerCase(), attrs),
    )
    .replace(
      /<(include-content|live-demo)\b([^>]*)>\s*<\/\1>/gi,
      (full, tagName, attrs) => replaceTag(full, tagName.toLowerCase(), attrs),
    );

  return { markdown, usedInstall, usedApi, usedDemos };
}

function getAttr(attrs, name) {
  const re = new RegExp(`\\b${name}\\s*=\\s*["']([^"']+)["']`, "i");
  return attrs.match(re)?.[1];
}

function demoNameFromSrc(src) {
  if (!src) return undefined;
  const trimmed = src.replace(/\/+$/, "");
  const slash = trimmed.lastIndexOf("/");
  return slash >= 0 ? trimmed.slice(slash + 1) : trimmed;
}

function renderInstallationSection(lines, installation) {
  lines.push("## Installation", "");
  renderInstallationBody(lines, installation);
}

function renderInstallationBody(lines, installation) {
  lines.push(`\`${installation.name}\` v${installation.version}`, "");
  lines.push("```bash", installation.install.pnpm, "```", "");
  lines.push("```bash", installation.install.npm, "```", "");
  lines.push("```bash", installation.install.yarn, "```", "");
  lines.push("### Import", "");
  lines.push("```ts", installation.imports.js, "```", "");
  if (installation.imports.css) {
    lines.push("```css", installation.imports.css, "```", "");
  }
  if (installation.peerDependencies.length) {
    renderTable(
      lines,
      "### Peer dependencies",
      ["Package", "Version"],
      installation.peerDependencies,
      (p) => [`\`${p.name}\``, `\`${p.version}\``],
    );
  }
}

function renderDeclSections(lines, decl, { headingLevel, skipOuterHeading = false }) {
  const h = (n) => "#".repeat(headingLevel + n);

  const attributes = annotateAttributeSurfaces(decl);
  const hasApi =
    attributes.length ||
    decl.events.length ||
    decl._nucleus.listens.length ||
    decl._nucleus.defaultActions.length ||
    decl.slots.length ||
    decl._nucleus.expectedChildren.length ||
    decl.cssProperties.length ||
    decl._nucleus.cssClasses.length ||
    decl._nucleus.cssAliases.length;

  if (!hasApi) return;

  if (!skipOuterHeading) {
    lines.push(`${h(0)} API`, "");
  }
  if (attributes.length) {
    renderTable(
      lines,
      `${h(1)} Attributes`,
      ["Name", "Surface", "Type", "Default", "Values", "Description"],
      attributes,
      (a) => [
        `\`${a.name}\``,
        a.surface,
        typeText(a.type),
        a.default !== undefined
          ? `\`${JSON.stringify(coerceDefault(a.default, typeTextRaw(a.type)))}\``
          : "",
        valuesText(a.values),
        a.description ?? "",
      ],
    );
  }
  if (decl._nucleus.expectedChildren.length) {
    renderTable(
      lines,
      `${h(1)} Recognized Elements`,
      ["Relationship", "Selector", "Required", "Description"],
      decl._nucleus.expectedChildren,
      (c) => [
        `\`${c.selector}\``,
        c.relationship,
        c.required ? "yes" : "no",
        c.description ?? "",
      ],
    );
  }
  if (decl.slots.length) {
    renderTable(
      lines,
      `${h(1)} Slots`,
      ["Name", "Description"],
      decl.slots,
      (s) => [`\`${s.name}\``, s.description ?? ""],
    );
  }
  if (decl.events.length) {
    renderTable(
      lines,
      `${h(1)} Fires`,
      ["Name", "Description"],
      decl.events,
      (e) => [`\`${e.name}\``, e.description ?? ""],
    );
  }
  if (decl._nucleus.listens.length) {
    renderTable(
      lines,
      `${h(1)} Listens for`,
      ["Name", "Description"],
      decl._nucleus.listens,
      (e) => [`\`${e.name}\``, e.description ?? ""],
    );
  }
  if (decl._nucleus.defaultActions.length) {
    renderTable(
      lines,
      `${h(1)} Default actions`,
      ["Event", "Default behavior (unless preventDefault() is called)"],
      decl._nucleus.defaultActions,
      (e) => [`\`${e.name}\``, e.description ?? ""],
    );
  }
  if (decl.cssProperties.length) {
    renderTable(
      lines,
      `${h(1)} CSS Custom Properties`,
      ["Name", "Syntax", "Default", "Description"],
      decl.cssProperties,
      (c) => [
        `\`${c.name}\``,
        c.syntax ? `\`${c.syntax}\`` : "",
        c.default ? `\`${c.default}\`` : "",
        c.description ?? "",
      ],
    );
  }
  if (decl._nucleus.cssClasses.length) {
    renderTable(
      lines,
      `${h(1)} CSS Classes`,
      ["Name", "Description"],
      decl._nucleus.cssClasses,
      (c) => [`\`.${c.name}\``, c.description ?? ""],
    );
  }
  if (decl._nucleus.cssAliases.length) {
    renderTable(
      lines,
      `${h(1)} CSS Aliases`,
      ["Alias", "Kind", "Matches", "Description"],
      decl._nucleus.cssAliases,
      (a) => [
        `\`${a.name}\``,
        a.kind ?? "element",
        (a.selectors ?? []).map((s) => `\`${s}\``).join(", "),
        a.description ?? "",
      ],
    );
  }
}

// Annotates each attribute with `surface` from the linked field's
// `_nucleus.surface` (falling back to readonly → state / else option for
// older CEMs). Keeps a single Attributes table instead of segregating
// options vs state.
function annotateAttributeSurfaces(decl) {
  const surfaceByField = new Map();
  for (const m of decl.members) {
    if (m.kind !== "field") continue;
    surfaceByField.set(
      m.name,
      m._nucleus?.surface ?? (m.readonly ? "state" : "option"),
    );
  }
  return (decl.attributes ?? []).map((a) => ({
    ...a,
    surface: a.fieldName
      ? (surfaceByField.get(a.fieldName) ?? "option")
      : "option",
  }));
}

function renderTable(lines, heading, headers, rows, renderRow) {
  const anyInherited = rows.some((r) => r.inheritedFrom);
  const finalHeaders = anyInherited ? [...headers, "Inherited from"] : headers;
  lines.push(heading, "");
  lines.push(`| ${finalHeaders.join(" | ")} |`);
  lines.push(`| ${finalHeaders.map(() => "---").join(" | ")} |`);
  for (const row of rows) {
    const cells = renderRow(row);
    if (anyInherited) cells.push(inheritedCell(row.inheritedFrom));
    lines.push(`| ${cells.map((c) => escapeCell(c)).join(" | ")} |`);
  }
  lines.push("");
}

function escapeCell(v) {
  return String(v ?? "").replace(/\|/g, "\\|").replace(/\n+/g, " ");
}

function typeText(type) {
  if (!type) return "";
  if (typeof type === "string") return `\`${type}\``;
  if (type.text) return `\`${type.text}\``;
  return "";
}

function typeTextRaw(type) {
  if (!type) return undefined;
  if (typeof type === "string") return type;
  return type.text;
}

function valuesText(values) {
  if (!values?.length) return "";
  return values.map((v) => `\`${formatValueToken(v)}\``).join(" \\| ");
}

/** Quote enum literals; leave freeform `@values` tokens as authored. */
function formatValueToken(v) {
  if (
    typeof v === "number" ||
    typeof v === "boolean" ||
    v === "" ||
    /^(true|false|-?\d+(?:\.\d+)?)$/.test(v) ||
    /^[\w.-]+$/.test(v)
  ) {
    return JSON.stringify(v);
  }
  return v;
}

/** Older CEMs stored number/boolean defaults as strings. */
function coerceDefault(value, type) {
  if (typeof value !== "string") return value;
  if (type === "number" && /^-?\d+(?:\.\d+)?$/.test(value)) return Number(value);
  if (type === "boolean") {
    if (value === "true") return true;
    if (value === "false") return false;
  }
  return value;
}

function inheritedCell(from) {
  return from ? `\`${from}\`` : "";
}
