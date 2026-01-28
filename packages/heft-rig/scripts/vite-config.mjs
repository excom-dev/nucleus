import postcssPresetEnv from "postcss-preset-env";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import atImport from "postcss-import";
import postcssMixins from "postcss-mixins";
import { transform } from "esbuild";
import dts from "vite-plugin-dts";
// import { analyzer } from 'vite-bundle-analyzer'


/**
 * @param {{
 *   mode: string;
 *   root: string;
 *   entryPath?: string;
 *   entryName?: string;
 *   entryType?: string;
 * }} options
 * @returns {import("vite").UserConfig}
 */
export function createRigViteConfig({ mode, root, entry }) {
  const rigRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const pkgPath = resolve(root, "package.json");
  const externalDependencies = [];
  if (existsSync(pkgPath)) {
    const pkg = JSON.parse(readFileSync(pkgPath, "utf-8"));
    externalDependencies.push(
      ...Object.keys(pkg.dependencies || {}),
      ...Object.keys(pkg.peerDependencies || {}),
    );
  }
  return {
    root,
    configFile: false,
    ...getConfig(mode, entry, externalDependencies, rigRoot, root),
  };
}

const baseBuildConfig = {
  emptyOutDir: false,
  outDir: "./dist",
};

const nodeResolve = createRequire(import.meta.url);

const cssConfig = {
  postcss: {
    plugins: [
      atImport({
        resolve(id, basedir) {
          if (id.startsWith(".") || id.startsWith("/")) return undefined;
          try {
            return nodeResolve.resolve(id, { paths: [basedir] });
          } catch {
            return undefined;
          }
        },
      }),
      postcssMixins,
      postcssPresetEnv({
        stage: 3,
        features: {
          "nesting-rules": true,
        },
        warnForUnsupportedFeatures: false, // Suppress warnings
      }),
    ],
  },
};

function getConfig(mode, entry, externalDependencies, rigRoot, packageRoot) {
  const configs = {
    dev: () => ({
      css: cssConfig,
      server: {
        port: 3001, // must be a port other than 5173
        host: true,
        watch: {
          usePolling: true,
          // leave default ignored (node_modules), or explicitly:
          ignored: ["**/node_modules/**"],
        },
      },
    }),
    test: () => ({
      test: {
        environment: "happy-dom",
        setupFiles: ["./setup.ts"],
        coverage: {
          provider: "v8",
          reporter: ["text", "json", "json-summary", "html"],
          reportsDirectory: "./coverage",
        },
      },
    }),
    "build-js": () => ({
      plugins: [
        dts({
          root: packageRoot,
          entryRoot: packageRoot,
          include: ["**/*.ts"],
          exclude: [
            "**/*.test.ts",
            "**/*.spec.ts",
            "**/test/**",
            "**/tests/**",
            "dist/**",
            "node_modules/**",
          ],
          outDir: "dist",
          rollupTypes: false,
          insertTypesEntry: false,
          tsconfigPath: resolve(
            rigRoot,
            "profiles/default/config/tsconfig.json"
          ),
          compilerOptions: {
            noEmit: false,
            declaration: true,
            emitDeclarationOnly: true,
          },
          beforeWriteFile(filePath, content) {
            if (!filePath.endsWith(".d.ts")) {
              return null;
            }
            const adjusted = content.replace(/(['"])\.\/src\//g, "$1../src/");
            return adjusted === content ? null : { filePath, content: adjusted };
          },
        }),
      ],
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
        outDir: "./dist",
      },
      preview: {
        port: 4173,
        host: true,
      },
    }),
  };
  return configs[mode]();
}

function minifyEs() {
  return {
    name: "post-build-minifier",
    apply: /** @type {"build"} */ ("build"),
    async writeBundle(options, bundle) {
      for (const file of Object.keys(bundle)) {
        if (file.endsWith(".min.js")) {
          const filePath = `${options.dir}/${file}`;
          const code = readFileSync(filePath, "utf-8");
          const result = await transform(code, { minify: true });
          writeFileSync(filePath, result.code, "utf-8");
        }
      }
    },
  };
}
