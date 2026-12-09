import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { realpath } from "node:fs/promises";

import { packageUrl, SITE_ORIGIN } from "./build-npm-readmes.mjs";
import { SITE_HOME } from "./site-base.mjs";

// The repository this rig lives in: `packages/heft-rig/scripts/` is three levels down.
const RIG_REPO_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../..",
);

const sortObjectAlphabetically = (obj) => {
  return Object.fromEntries(
    Object.entries(obj).sort((a, b) => a[0].localeCompare(b[0])),
  );
};

const uniqueArray = (arr) => {
  return [...new Set(arr)];
};

const dashToPascal = (str) => {
  return str
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("");
};

/*
 * Every published tarball ships `dist/` and nothing else by default:
 * `apply-exports` only ever points at `./dist/*` (it copies
 * `dist/exports.generated.json` verbatim), and npm always adds
 * `package.json`, `README*` and `LICENSE*` on top of the allowlist.
 * Build logs (`.rush/`, `rush-logs/`), `src/`, `support/`, `config/`
 * and `tsconfig.json` therefore stay out of the tarball.
 *
 * A package that genuinely ships more — the VS Code extension's
 * grammars, icons and Shiki bundle — declares those extras in its own
 * `files`; the formatter keeps them and only guarantees the per-type
 * defaults are present. Private packages own their `files` outright.
 */
const PUBLISHED_FILES = ["dist"];

/*
 * What npm search finds a package by. Only a package with a page on the docs
 * site gets them (`hasDocsPage`): an undocumented one is published, not
 * promoted. Function words (`router`, `tabs`, `fetch`, …) are the package's
 * own `keywords`.
 */
const STACK_KEYWORD = "nucleus-stack";
const ELEMENT_KEYWORDS = [
  "web-components",
  "web-component",
  "custom-elements",
  STACK_KEYWORD,
];

const PACKAGE_TYPE_DEFAULTS = {
  "kit-element": ({ _name, hasDocsPage }) => ({
    files: PUBLISHED_FILES,
    description: `<${_name}> custom element`,
    engines: { node: ">=24.13.0" },
    type: "module",
    scripts: {
      build: "node node_modules/@excom/heft-rig/scripts/vite-build.mjs",
      "build:watch":
        "node node_modules/@excom/heft-rig/scripts/vite-build-watch.mjs",
      format: "node node_modules/@excom/heft-rig/scripts/format.mjs",
      test: "node node_modules/@excom/heft-rig/scripts/vitest.mjs",
      coverage: "node node_modules/@excom/heft-rig/scripts/coverage.mjs",
      dev: "node node_modules/@excom/heft-rig/scripts/vite-dev.mjs",
      preview: "node node_modules/@excom/heft-rig/scripts/vite-preview.mjs",
    },
    dependencies: {
      "@excom/neutron": "workspace:^",
    },
    peerDependencies: {},
    devDependencies: {
      "@excom/heft-rig": "workspace:^",
    },
    keywords: [
      `${_name}`,
      ...(hasDocsPage ? ELEMENT_KEYWORDS : []),
      "neutron",
      "custom-elements",
    ],
  }),
  "element-base": ({ _name, hasDocsPage }) => ({
    files: PUBLISHED_FILES,
    description: `${dashToPascal(_name)} base for Neutron elements`,
    engines: { node: ">=24.13.0" },
    type: "module",
    scripts: {
      build: "node node_modules/@excom/heft-rig/scripts/vite-build.mjs",
      "build:watch":
        "node node_modules/@excom/heft-rig/scripts/vite-build-watch.mjs",
      format: "node node_modules/@excom/heft-rig/scripts/format.mjs",
      test: "node node_modules/@excom/heft-rig/scripts/vitest.mjs",
      coverage: "node node_modules/@excom/heft-rig/scripts/coverage.mjs",
      dev: "node node_modules/@excom/heft-rig/scripts/vite-dev.mjs",
      preview: "node node_modules/@excom/heft-rig/scripts/vite-preview.mjs",
    },
    dependencies: {
      "@excom/neutron": "workspace:^",
    },
    peerDependencies: {},
    devDependencies: {
      "@excom/heft-rig": "workspace:^",
    },
    keywords: [
      `${dashToPascal(_name)}`,
      _name,
      ...(hasDocsPage ? ELEMENT_KEYWORDS : []),
      "neutron",
      "kit-element-base",
      "custom-elements",
    ],
  }),
  library: ({ _name, hasDocsPage }) => ({
    files: PUBLISHED_FILES,
    description: `${_name} library`,
    engines: { node: ">=24.13.0" },
    type: "module",
    scripts: {
      build: "node node_modules/@excom/heft-rig/scripts/vite-build.mjs",
      "build:watch":
        "node node_modules/@excom/heft-rig/scripts/vite-build-watch.mjs",
      format: "node node_modules/@excom/heft-rig/scripts/format.mjs",
      test: "node node_modules/@excom/heft-rig/scripts/vitest.mjs",
      coverage: "node node_modules/@excom/heft-rig/scripts/coverage.mjs",
    },
    dependencies: {},
    peerDependencies: {},
    devDependencies: {
      "@excom/heft-rig": "workspace:^",
    },
    keywords: [`${_name}`, ...(hasDocsPage ? [STACK_KEYWORD] : [])],
  }),
  "heft-rig": ({ _name }) => ({
    files: [],
    description: `Heft Rig for Monorepo`,
    engines: { node: ">=24.13.0" },
    type: "module",
    scripts: {
      build: `node -e "console.log('${_name}: no build output')"`,
      "build:watch": `node -e "console.log('${_name}: no build watch')"`,
      format: `node -e "console.log('${_name}: no format')"`,
      // The rig tests its own scripts with the vitest runner it ships.
      test: "node scripts/vitest.mjs",
      coverage: "node scripts/coverage.mjs",
    },
    dependencies: {},
    peerDependencies: {},
    devDependencies: {},
    keywords: [],
  }),
  // Never published, nothing to build: the rig runs its tests and formatting.
  app: ({ _name }) => ({
    files: [],
    description: `${_name} app`,
    engines: { node: ">=24.13.0" },
    type: "module",
    scripts: {
      build: `node -e "console.log('${_name}: no build output')"`,
      format: "node node_modules/@excom/heft-rig/scripts/format.mjs",
      test: "node node_modules/@excom/heft-rig/scripts/vitest.mjs",
      coverage: "node node_modules/@excom/heft-rig/scripts/coverage.mjs",
    },
    dependencies: {},
    peerDependencies: {},
    devDependencies: {
      "@excom/heft-rig": "workspace:^",
    },
    keywords: [_name, "app"],
  }),
  other: ({ _name, engines }) => ({
    files: PUBLISHED_FILES,
    description: `Package ${_name}`,
    engines: { ...engines },
    type: undefined,
    scripts: {
      build: `node -e "console.log('${_name}: no build output')"`,
      "build:watch": `node -e "console.log('${_name}: no build watch')"`,
      format: `node -e "console.log('${_name}: no format')"`,
      test: `node -e "console.log('${_name}: no tests')"`,
      coverage: `node -e "console.log('${_name}: no coverage')"`,
    },
    dependencies: {},
    peerDependencies: {},
    devDependencies: {
      "@excom/heft-rig": "workspace:^",
    },
    keywords: [`${_name}`],
  }),
  tool: ({ _name, hasDocsPage }) => ({
    files: PUBLISHED_FILES,
    description: `${_name} tool`,
    engines: { node: ">=24.13.0" },
    type: "module",
    scripts: {
      build: "node node_modules/@excom/heft-rig/scripts/vite-build.mjs",
      "build:watch":
        "node node_modules/@excom/heft-rig/scripts/vite-build-watch.mjs",
      format: "node node_modules/@excom/heft-rig/scripts/format.mjs",
      test: "node node_modules/@excom/heft-rig/scripts/vitest.mjs",
      coverage: "node node_modules/@excom/heft-rig/scripts/coverage.mjs",
    },
    dependencies: {},
    peerDependencies: {},
    devDependencies: {
      "@excom/heft-rig": "workspace:^",
    },
    keywords: [_name, "tool", ...(hasDocsPage ? [STACK_KEYWORD] : [])],
  }),
  site: ({ _name }) => ({
    files: PUBLISHED_FILES,
    description: `${_name} site`,
    engines: { node: ">=24.13.0" },
    type: "module",
    scripts: {
      build: "node node_modules/@excom/heft-rig/scripts/vite-build.mjs",
      "build:watch":
        "node node_modules/@excom/heft-rig/scripts/vite-build-watch.mjs",
      format: "node node_modules/@excom/heft-rig/scripts/format.mjs",
      test: "node node_modules/@excom/heft-rig/scripts/vitest.mjs",
      coverage: "node node_modules/@excom/heft-rig/scripts/coverage.mjs",
      dev: "node node_modules/@excom/heft-rig/scripts/vite-dev.mjs",
      preview: "node node_modules/@excom/heft-rig/scripts/vite-preview.mjs",
    },
    dependencies: {},
    peerDependencies: {},
    devDependencies: {
      "@excom/heft-rig": "workspace:^",
    },
    keywords: [`${_name}`, "site"],
  }),
};

// Docs-site sidebar groups a package may opt into with `excom.navGroup`.
const NAV_GROUPS = ["libraries"];

const buildPackageJson = (packageConfig) => {
  const { packageType, navGroup } = packageConfig.excom ?? {};
  if (packageType && !PACKAGE_TYPE_DEFAULTS[packageType]) {
    throw new Error(`Invalid package type: ${packageType}`);
  }
  if (navGroup !== undefined && !NAV_GROUPS.includes(navGroup)) {
    throw new Error(
      `Invalid navGroup: ${navGroup} (allowed: ${NAV_GROUPS.join(", ")})`,
    );
  }
  return PACKAGE_TYPE_DEFAULTS[packageType]
    ? PACKAGE_TYPE_DEFAULTS[packageType](packageConfig)
    : PACKAGE_TYPE_DEFAULTS.other(packageConfig);
};

const readJsonIfExists = (file) =>
  readFile(file, "utf8").then(JSON.parse, () => undefined);

/** Whether the package is one of `<repoRoot>/packages/*`, symbolic links resolved. */
const livesIn = async (packageRoot, repoRoot) => {
  try {
    const [packageReal, repoReal] = await Promise.all([
      realpath(packageRoot),
      realpath(repoRoot),
    ]);
    return packageReal.startsWith(path.join(repoReal, "packages") + path.sep);
  } catch {
    return false;
  }
};

/**
 * A package has a page on the docs site when the site lists it as a dependency
 * and it is not `excom.documented: false`: the rule the docs pipeline collects
 * by (`site-packages.mjs`), read from committed files only, so the answer is
 * the same before and after a build.
 */
const hasDocsPageIn = async (pkg, repoRoot) => {
  if (pkg.private || pkg.excom?.documented === false) return false;
  const site = await readJsonIfExists(
    path.resolve(repoRoot, "packages/docs-site/package.json"),
  );
  return [site?.dependencies, site?.devDependencies].some(
    (deps) => deps && pkg.name in deps,
  );
};

/*
 * A homepage this script wrote follows the package's docs page: the page when
 * it has one, the docs home otherwise (the README on GitHub is what it wrote
 * before). Any other value is the package's own and stays.
 */
const resolveHomepage = (homepage, _name, hasDocsPage) => {
  const page = packageUrl(_name);
  const home = `${SITE_ORIGIN}${SITE_HOME}`;
  const generated = [
    `https://github.com/excom-dev/nucleus/tree/main/packages/${_name}/support/docs/README.md`,
    page,
    home,
  ];
  if (homepage && !generated.includes(homepage)) return homepage;
  return hasDocsPage ? page : home;
};

// should only be run in the CI...
/**
 * @param {string} [packageRoot=process.cwd()]
 * @param {{ repoRoot?: string }} [options] the repository whose docs site decides
 *   homepages and discovery keywords; a package outside it gets neither
 */
export async function formatPackageJson(
  packageRoot = process.cwd(),
  { repoRoot = RIG_REPO_ROOT } = {},
) {
  const pkg = JSON.parse(
    await readFile(path.resolve(packageRoot, "package.json"), "utf8"),
  );
  const {
    name,
    version,
    displayName,
    description,
    license,
    engines,
    type,
    files,
    scripts,
    dependencies,
    peerDependencies,
    devDependencies,
    repository,
    homepage,
    bugs,
    keywords,
    excom,
    ...rest
  } = pkg;

  if (!name || !version) {
    throw new Error("Package name and version are required");
  }

  let formattedPackageJson;

  if (excom) {
    const _name = name.replace(/^@[^/]+\//, "");

    // rename field
    const isPrivate = pkg.private;
    // a package of another repository that links the rig has no page on this docs site
    const inRepo = await livesIn(packageRoot, repoRoot);
    const hasDocsPage = inRepo && (await hasDocsPageIn(pkg, repoRoot));
    delete pkg.private;

    const defaults = buildPackageJson({
      _name,
      isPrivate,
      hasDocsPage,
      ...pkg,
    });

    formattedPackageJson = {
      name,
      ...(isPrivate ? { private: true } : {}),
      version: version,
      displayName,
      description: description || defaults.description,
      license: license || "MIT",
      engines: sortObjectAlphabetically({
        ...defaults.engines,
        ...(engines || {}),
      }),
      type: type || defaults.type,
      // Published packages always get an allowlist (`dist` plus whatever
      // extras the package declares); private ones keep their own.
      files: isPrivate
        ? files
        : uniqueArray([...(defaults.files || []), ...(files || [])]),
      scripts: {
        ...defaults.scripts,
        ...(scripts || {}),
      },
      // A package never depends on itself (a template default such as
      // `@excom/neutron` for `element-base` would make Rush's graph cyclic)
      dependencies: sortObjectAlphabetically(
        Object.fromEntries(
          Object.entries({
            ...defaults.dependencies,
            ...(dependencies || {}),
          }).filter(([dep]) => dep !== name),
        ),
      ),
      peerDependencies: sortObjectAlphabetically({
        ...defaults.peerDependencies,
        ...(peerDependencies || {}),
      }),
      devDependencies: sortObjectAlphabetically({
        ...defaults.devDependencies,
        ...(devDependencies || {}),
      }),
      repository: isPrivate
        ? undefined
        : repository || {
            url: "excom-dev/nucleus",
            directory: `packages/${_name}`,
          },
      homepage: isPrivate
        ? undefined
        : inRepo
          ? resolveHomepage(homepage, _name, hasDocsPage)
          : homepage,
      // a private package keeps its own, if any: it may live in another repository
      bugs: bugs || (isPrivate ? undefined : `https://github.com/excom-dev/nucleus/issues`),
      keywords: uniqueArray([...defaults.keywords, ...(keywords || [])]),
      excom: sortObjectAlphabetically(excom),
      ...sortObjectAlphabetically(rest || {}),
    };
  } else {
    formattedPackageJson = pkg;
  }

  await writeFile(
    path.resolve(packageRoot, "package.json"),
    // the trailing newline is what the `format` script's Prettier pass leaves
    JSON.stringify(formattedPackageJson, null, 2) + "\n",
  );
}

async function isMain() {
  if (!process.argv[1]) return false;
  try {
    const resolvedArg = path.resolve(process.cwd(), process.argv[1]);
    const thisFile = fileURLToPath(import.meta.url);
    const [argRealPath, fileRealPath] = await Promise.all([
      realpath(resolvedArg),
      realpath(thisFile),
    ]);
    return argRealPath === fileRealPath;
  } catch {
    return false;
  }
}

if (await isMain()) {
  await formatPackageJson();
}
