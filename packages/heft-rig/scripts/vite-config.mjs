import postcssPresetEnv from "postcss-preset-env";
import { access, readFile, writeFile } from "node:fs/promises";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve, dirname, relative, extname } from "node:path";
import { fileURLToPath } from "node:url";
import compression from "compression";
import atImport from "postcss-import";
import postcssCustomSelectors from "postcss-custom-selectors";
import importExtGlob from "postcss-import-ext-glob";
import postcssMixins from "postcss-mixins";
import postcssNesting from "postcss-nesting";
import { transform } from "esbuild";
import dts from "vite-plugin-dts";
// import { analyzer } from 'vite-bundle-analyzer'

/** Quark `default-module` URLs that must emit stable, non-hashed filenames. */
const SITE_QUARK_MODULES = ["import-files", "demo-utils"];

/**
 * @param {{
 *   mode: string;
 *   root: string;
 *   entry?: string | { name: string; type: string; path: string };
 *   packageRoot?: string;
 * }} options
 * @returns {Promise<import("vite").UserConfig>}
 */
export async function createRigViteConfig({ mode, root, entry, packageRoot }) {
  const rigRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const pkgRoot = packageRoot ?? root;
  const externalDependencies = [];
  // Site builds bundle dependencies; lib builds keep them external.
  const isLibBuild = mode.startsWith("build-") && mode !== "build-site";
  if (isLibBuild) {
    const pkgPath = resolve(pkgRoot, "package.json");
    if (await fileExists(pkgPath)) {
      const pkg = JSON.parse(await readFile(pkgPath, "utf-8"));
      externalDependencies.push(
        ...Object.keys(pkg.dependencies || {}),
        ...Object.keys(pkg.peerDependencies || {}),
      );
    }
  }
  return {
    root,
    configFile: false,
    ...(await getConfig(mode, entry, externalDependencies, rigRoot, pkgRoot)),
  };
}

const baseBuildConfig = {
  emptyOutDir: false,
  outDir: "./dist",
};

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
};

const cssConfig = {
  postcss: {
    plugins: [
      // `postcss-import-ext-glob` rewrites `@import-glob "pattern"` into
      // concrete `@import "/abs/path"` statements so that `postcss-import`
      // can inline them. We register it twice:
      //
      //   1. At the top of the chain, so globs in the entry file get
      //      expanded BEFORE Vite's auto-injected `postcss-import` runs.
      //   2. As a nested plugin inside our own `postcss-import`, so that
      //      transitive `@import-glob`s inside imported files
      //      (e.g. `valence/src/components.css`) are still expanded
      //      on the recursive pass.
      //
      // NOTE: in `vite dev`, Vite unshifts its own `postcss-import` to
      // position 0 of `postcssPlugins` whenever the entry CSS contains
      // any `@import`. That instance has no glob support, so any
      // `@import-glob` inside files that Vite pre-resolves (i.e. files
      // pulled in via bare-specifier `@import "@scope/pkg/..."`) will be
      // dropped on the floor. To stay portable across `dev` and `build`,
      // CSS files that may be transitively imported by another package
      // should NOT use `@import-glob`; they should list their imports
      // explicitly. The glob plugin remains useful for entries inside
      // the package being built (where Vite's atImport doesn't run
      // before us).
      importExtGlob(),
      atImport({
        plugins: [importExtGlob()],
      }),
      postcssMixins,
      // `postcss-custom-selectors` expands `@custom-selector :--name a, b, c;`
      // definitions and substitutes references like `:--name` (or
      // `:--name:hover`) with the underlying selector list. We use this to
      // declare semantic atom aliases once (`:--article` -> `article,
      // [role="article"], .atom-article`) and reuse them across components
      // without resorting to nested `@mixin atom` ladders.
      //
      // Order: must run AFTER `postcss-mixins` (so any `:--name` references
      // produced by mixin bodies still get substituted) and BEFORE
      // `postcss-nesting` (so nested rules see the substituted selector
      // lists when they're flattened).
      //
      // `preserve: false` (default) drops the `@custom-selector` definitions
      // from the final CSS output.
      postcssCustomSelectors(),
      // Run `postcss-nesting` standalone (instead of via postcss-preset-env's
      // `nesting-rules` feature) so that we can pass the
      // `noIsPseudoSelector: true` option. postcss-preset-env@10 silently
      // drops options that aren't on its internal allow-list, so the option
      // would otherwise be ignored.
      //
      // We also explicitly request `edition: "2021"`. As of postcss-nesting
      // 14 (the `2024-02` edition is default), the `:is(...)` wrapping for
      // selector-list parents was made non-optional to follow the latest
      // CSS Nesting spec exactly. We opt back into the older edition here
      // because:
      //   - Every framework rule is wrapped in `@layer { }`, so consumer
      //     overrides always win regardless of intra-framework specificity
      //     — the spec-mandated `:is()` wrapping has no observable benefit
      //     for our cascade.
      //   - The framework's atom-alias mixins emit selector lists
      //     (`tag, [role=tag], .atom-tag`) on essentially every rule, so
      //     the wrapping otherwise dominates the output and produces
      //     unreadable, deeply-nested `:is(...)` chains.
      //
      // Caveat: the `2021` edition is documented as eventually-removed, so
      // if a future major bump of postcss-nesting drops it we'll need to
      // either pin the version or revisit (e.g. write the `:is()` wrapper
      // ourselves at source via `:where()`/`:is()` in the atom mixin).
      postcssNesting({
        edition: "2021",
        noIsPseudoSelector: true,
      }),
      postcssPresetEnv({
        stage: 3,
        features: {
          "nesting-rules": false,
        },
        warnForUnsupportedFeatures: false, // Suppress warnings
      }),
    ],
  },
};

/**
 * Quark resolves `default-module="/import-files"` via native dynamic
 * `import()` (see `@excom-dev/uikit-utils` `resolveModuleReference`), so
 * production must expose stable `/import-files` + `/demo-utils` URLs.
 * Vite emits `*.js`; this middleware rewrites the extensionless paths.
 */
function quarkModuleRewritePlugin() {
  const rewrite = (req, _res, next) => {
    const [pathname, search] = (req.url ?? "").split("?");
    if (SITE_QUARK_MODULES.some((name) => pathname === `/${name}`)) {
      req.url = `${pathname}.js${search ? `?${search}` : ""}`;
    }
    next();
  };
  return {
    name: "quark-module-extensionless",
    configurePreviewServer(server) {
      server.middlewares.use(rewrite);
    },
  };
}

function siteDevPlugins({ rushRoot }) {
  const plugins = [
    {
      name: "dev-server-gzip",
      configureServer(server) {
        server.middlewares.use(compression({ threshold: 0 }));
      },
    },
  ];
  // Serves files at `/packages/<pkg>/<...rest>` from the rush root so the
  // docs site can reference per-package assets during local development.
  if (rushRoot) {
    plugins.push({
      name: "serve-workspace-packages",
      configureServer(server) {
        server.middlewares.use(async (req, res, next) => {
          const url = req.url?.split("?")[0];
          if (!url || !url.startsWith("/packages/")) return next();
          const abs = resolve(rushRoot, url.replace(/^\//, ""));
          if (!abs.startsWith(resolve(rushRoot, "packages") + "/")) {
            return next();
          }
          try {
            const s = await stat(abs);
            if (!s.isFile()) return next();
          } catch {
            return next();
          }
          const type = MIME[extname(abs).toLowerCase()] ?? "application/octet-stream";
          res.setHeader("content-type", type);
          createReadStream(abs).pipe(res);
        });
      },
    });
  }
  return plugins;
}

async function getConfig(
  mode,
  entry,
  externalDependencies,
  rigRoot,
  packageRoot,
) {
  const configs = {
    // Demo playground rooted at `support/demos` (element packages).
    dev: async () => {
      const viteRoot = resolve(packageRoot, "support/demos");
      const entryPath =
        typeof entry === "string"
          ? entry
          : entry?.path ?? resolve(viteRoot, "index.html");
      const entryUrl = "/" + relative(viteRoot, entryPath);
      const rushRoot = await findRushRoot(packageRoot);
      const plugins = [
        ...siteDevPlugins({ rushRoot }),
        {
          name: "serve-demo-html",
          configureServer(server) {
            server.middlewares.use((req, res, next) => {
              if (req.url === "/" || req.url?.startsWith("/?")) {
                req.url = entryUrl + (req.url?.slice(1) || "");
              }
              next();
            });
          },
        },
        // Strip Vite's auto-injected `<script type="module" src="/@vite/client">`
        // from HTML that isn't the page entry. Demo HTML under the Vite root
        // would otherwise open a redundant HMR WebSocket per template fetch.
        {
          name: "strip-vite-client-from-subtemplates",
          transformIndexHtml: {
            order: "post",
            handler(html, ctx) {
              const path = ctx.path?.split("?")[0];
              if (path === entryUrl || path === "/") return html;
              return html.replace(
                /<script\b[^>]*\/@vite\/client[^>]*><\/script>\s*/g,
                "",
              );
            },
          },
        },
      ];
      return {
        css: cssConfig,
        plugins,
        server: {
          port: 3001,
          host: true,
          watch: {
            usePolling: true,
            ignored: ["**/node_modules/**"],
          },
        },
      };
    },
    // Full site (e.g. docs-site) rooted at the package root with `public/`.
    "dev-site": async () => {
      const rushRoot = await findRushRoot(packageRoot);
      return {
        base: process.env.DOCS_SITE_BASE || "/",
        publicDir: resolve(packageRoot, "public"),
        css: cssConfig,
        plugins: siteDevPlugins({ rushRoot }),
        server: {
          port: 3001,
          host: true,
          watch: {
            usePolling: true,
            ignored: ["**/node_modules/**"],
          },
        },
      };
    },
    "build-site": async () => {
      const quarkInputs = Object.fromEntries(
        SITE_QUARK_MODULES.map((name) => [
          name,
          resolve(packageRoot, `${name}.ts`),
        ]),
      );
      return {
        base: process.env.DOCS_SITE_BASE || "/",
        publicDir: resolve(packageRoot, "public"),
        css: cssConfig,
        build: {
          outDir: resolve(packageRoot, "dist"),
          emptyOutDir: true,
          // Docs site pulls many packages into one graph; 500 kB is expected.
          // Vite's chunk warning is treated as a Rush "warning" and fails CI
          // (`rush build` defaults allowWarningsInSuccessfulBuild=false).
          chunkSizeWarningLimit: 2000,
          rollupOptions: {
            // Quark loads these via runtime `import(origin + "/demo-utils")`.
            // Without preserving entry exports, Rollup tree-shakes them to
            // empty chunks because nothing in the static graph imports them.
            preserveEntrySignatures: "exports-only",
            input: {
              main: resolve(packageRoot, "index.html"),
              ...quarkInputs,
            },
            output: {
              entryFileNames: (chunk) =>
                SITE_QUARK_MODULES.includes(chunk.name)
                  ? "[name].js"
                  : "assets/[name]-[hash].js",
              chunkFileNames: "assets/[name]-[hash].js",
              assetFileNames: "assets/[name]-[hash][extname]",
            },
          },
        },
      };
    },
    test: async () => {
      // Try to find setup.ts in common locations
      const possibleSetupPaths = [
        resolve(packageRoot, "./test/setup.ts"),
      ];
      const setupFile = await findExistingPath(possibleSetupPaths);
      
      // Always include the default setup file from heft-rig
      const defaultSetupFile = resolve(packageRoot, "./node_modules/@excom-dev/heft-rig/profiles/default/config/setup.ts");
      const setupFiles = [defaultSetupFile];
      if (setupFile && setupFile !== defaultSetupFile) {
        setupFiles.push(setupFile);
      }

      const isIndividualPackage = packageRoot.includes("packages");

      const testAliases = await buildWorkspaceAliases(packageRoot);
      testAliases.push({
        find: "@vitest/coverage-v8",
        replacement: resolve(rigRoot, "node_modules/@vitest/coverage-v8"),
      });
      return {
        resolve: {
          preserveSymlinks: true,
          alias: testAliases,
        },
        test: {
          projects: isIndividualPackage ? undefined : ['packages/*'],
          include: ["**/*.test.ts"],
          globals: true,
          passWithNoTests: true,
          environment: "happy-dom",
          setupFiles: setupFiles,
          coverage: {
            provider: "v8",
            reporter: ["text", "json", "json-summary", "html"],
            reportsDirectory: "./coverage",
          },
        },
      };
    },
    "build-js": async () => ({
      plugins: (await shouldGenerateDeclarations(entry.path, packageRoot))
        ? [
            dts({
              root: packageRoot,
              entryRoot: packageRoot,
              rollupTypes: false,
              insertTypesEntry: false,
              tsconfigPath: resolve(packageRoot, "./tsconfig.json"),
              beforeWriteFile(filePath, content) {
                if (!filePath.endsWith(".d.ts")) {
                  return null;
                }
                // Rewrite import paths: ./src/* -> ../src/* for files in dist/
                // This handles the case where source files import from ./src/
                // but generated .d.ts files in dist/ need ../src/
                // Matches:
                //   - import ... from "./src/..."
                //   - import ... from './src/...'
                //   - export * from "./src/..."
                //   - export ... from "./src/..."
                const adjusted = content.replace(
                  /((?:import|export)(?:\s+.*?)?\s+from\s+['"])(\.\/src\/)/g,
                  "$1../src/",
                );
                return adjusted === content
                  ? null
                  : { filePath, content: adjusted };
              },
            }),
          ]
        : [],
      build: {
        ...baseBuildConfig,
        minify: false,
        sourcemap: false,
        lib: {
          entry: entry.path,
          formats: ["esm"],
          name: entry.name,
          fileName: () => `${entry.name}.js`,
        },
        rollupOptions: {
          external: externalDependencies,
          preserveEntrySignatures: "exports-only",
          output: {
            exports: "named",
            inlineDynamicImports: false,
            chunkFileNames: "[name].js",
            manualChunks: () => null,
          },
        },
      },
    }),
    "build-js-min": () => ({
      plugins: [minifyEs()],
      build: {
        ...baseBuildConfig,
        minify: "esbuild",
        sourcemap: true,
        lib: {
          entry: entry.path,
          formats: ["esm"],
          name: entry.name,
          fileName: () => `${entry.name}.min.js`,
        },
        rollupOptions: {
          external: externalDependencies,
          preserveEntrySignatures: "exports-only",
          output: {
            exports: "named",
            inlineDynamicImports: false,
            chunkFileNames: "[name].js",
            manualChunks: () => null,
          },
        },
      },
    }),
    "build-js-bundle": () => ({
      // plugins: [analyzer()],
      build: {
        ...baseBuildConfig,
        minify: "esbuild",
        sourcemap: true,
        lib: {
          entry: entry.path,
          formats: ["umd"],
          name: entry.name,
          fileName: () => `${entry.name}.umd.min.js`,
        },
        rollupOptions: {
          external: [],
          output: {
            inlineDynamicImports: true,
            chunkFileNames: "[name].js",
          },
        },
      },
    }),
    "build-css": () => ({
      css: cssConfig,
      build: {
        ...baseBuildConfig,
        minify: false,
        sourcemap: false,
        rollupOptions: {
          input: entry.path,
          output: {
            assetFileNames: `${entry.name}.css`,
          },
        },
      },
    }),
    "build-css-min": () => ({
      css: cssConfig,
      build: {
        ...baseBuildConfig,
        minify: true,
        sourcemap: true,
        rollupOptions: {
          input: entry.path,
          output: {
            assetFileNames: `${entry.name}.min.css`,
          },
        },
      },
    }),
    "build-css-bundle": () => ({
      css: cssConfig,
      build: {
        ...baseBuildConfig,
        minify: true,
        sourcemap: true,
        cssCodeSplit: true,
        rollupOptions: {
          input: entry.path,
          output: {
            assetFileNames: `${entry.name}.bundle.min.css`,
          },
        },
      },
    }),
    preview: () => ({
      build: {
        outDir: resolve(packageRoot, "dist"),
      },
      preview: {
        port: 4173,
        host: true,
      },
      plugins: [quarkModuleRewritePlugin()],
    }),
  };
  return configs[mode] ? await configs[mode]() : undefined;
}

function minifyEs() {
  return {
    name: "post-build-minifier",
    apply: /** @type {"build"} */ ("build"),
    async writeBundle(options, bundle) {
      for (const file of Object.keys(bundle)) {
        if (file.endsWith(".min.js")) {
          const filePath = `${options.dir}/${file}`;
          const code = await readFile(filePath, "utf-8");
          const result = await transform(code, { minify: true });
          await writeFile(filePath, result.code, "utf-8");
        }
      }
    },
  };
}

/**
 * Reads and resolves tsconfig.json, checking if declaration is enabled
 * Respects the extends property and local overrides
 */
async function shouldGenerateDeclarations(entryFile, packageRoot) {
  // In the future, this will need to handle more than just index.ts.
  // The orchestrator process will likely need to run a separate dts generation process.
  if (!entryFile.endsWith("index.ts")) return false;
  const tsconfigPath = resolve(packageRoot, "./tsconfig.json");
  if (!(await fileExists(tsconfigPath))) {
    return true; // Default to generating declarations if no tsconfig
  }

  const tsconfigContent = await readFile(tsconfigPath, "utf-8");
  const tsconfig = JSON.parse(tsconfigContent);

  // Check if declaration is explicitly set to false in local config
  // This takes precedence over any extended config
  if (tsconfig.compilerOptions?.declaration === false) {
    return false;
  }

  // If declaration is explicitly true, generate declarations
  if (tsconfig.compilerOptions?.declaration === true) {
    return true;
  }

  // If extends is present and declaration is not set locally, check extended config
  if (tsconfig.extends && tsconfig.compilerOptions?.declaration === undefined) {
    const nodeRequire = createRequire(import.meta.url);
    try {
      const extendedPath = nodeRequire.resolve(tsconfig.extends, {
        paths: [packageRoot],
      });
      const extendedContent = await readFile(extendedPath, "utf-8");
      const extendedConfig = JSON.parse(extendedContent);
      // Respect the extended config's declaration setting
      return extendedConfig.compilerOptions?.declaration !== false;
    } catch (e) {
      // If we can't resolve the extended config, default to generating declarations
      return true;
    }
  }

  return true; // Default to generating declarations
}


function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function findRushRoot(startDir) {
  let current = startDir;
  while (true) {
    if (await fileExists(resolve(current, "rush.json"))) {
      return current;
    }
    const parent = dirname(current);
    if (parent === current) {
      return null;
    }
    current = parent;
  }
}

async function buildWorkspaceAliases(packageRoot) {
  // `buildWorkspaceAliases` aliases dependencies to their source files, not the dist files
  // used only for `test` mode
  const rushRoot = await findRushRoot(packageRoot);
  if (!rushRoot) {
    return [];
  }
  const rushPath = resolve(rushRoot, "rush.json");
  const rushConfig = JSON.parse(await readFile(rushPath, "utf-8"));
  const aliases = [];
  for (const project of rushConfig.projects || []) {
    const { packageName, projectFolder } = project || {};
    if (typeof packageName !== "string" || typeof projectFolder !== "string") {
      continue;
    }
    const projectRoot = resolve(rushRoot, projectFolder);
    const indexPath = resolve(projectRoot, "index.ts");
    if (await fileExists(indexPath)) {
      aliases.push({
        find: new RegExp(`^${escapeRegExp(packageName)}$`),
        replacement: indexPath,
      });
    }
    aliases.push({
      find: new RegExp(`^${escapeRegExp(packageName)}\\/(.+)$`),
      replacement: `${projectRoot}/$1`,
    });
  }
  return aliases;
}

async function fileExists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function findExistingPath(paths) {
  for (const candidate of paths) {
    if (await fileExists(candidate)) {
      return candidate;
    }
  }
  return undefined;
}