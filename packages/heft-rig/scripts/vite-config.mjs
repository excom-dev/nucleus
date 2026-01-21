import postcssPresetEnv from "postcss-preset-env";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import postcssMixins from "postcss-mixins";
import { transform } from "esbuild";
import dts from "vite-plugin-dts";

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
    ...getConfig(mode, entry, externalDependencies),
  };
}

const baseBuildConfig = {
  emptyOutDir: false,
  outDir: "./dist",
};

const cssConfig = {
  postcss: {
    plugins: [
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

function getConfig(mode, entry, externalDependencies) {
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
      // plugins: [dts()],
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
        minify: true,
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
      build: {
        ...baseBuildConfig,
        minify: true,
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
