import postcssPresetEnv from "postcss-preset-env";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vite";
import { patchCssModules } from "vite-css-modules";

export default defineConfig(({ mode }) => {
  const jsEntry = resolve(process.cwd(), "index.ts");
  const cssEntry = resolve(process.cwd(), "index.css");
  const hasJsEntry = existsSync(jsEntry);
  const hasCssEntry = existsSync(cssEntry);
  const entry =
    hasJsEntry && hasCssEntry
      ? { index: jsEntry, styles: cssEntry }
      : hasCssEntry
        ? cssEntry
        : jsEntry;

  const pkgPath = resolve(process.cwd(), "package.json");
  const external: string[] = [];
  if (existsSync(pkgPath)) {
    const pkg = JSON.parse(readFileSync(pkgPath, "utf-8"));
    external.push(
      ...Object.keys(pkg.dependencies || {}),
      ...Object.keys(pkg.peerDependencies || {})
    );
  }

  return {
    test: {
      environment: "happy-dom",
      setupFiles: ["./setup.ts"],
      coverage: {
        provider: "v8",
        reporter: ["text", "json", "json-summary", "html"],
        reportsDirectory: "./coverage",
      },
    },
    css: {
      postcss: {
        plugins: [
          postcssPresetEnv({
            stage: 3,
            features: {
              "nesting-rules": true,
            },
            warnForUnsupportedFeatures: false, // Suppress warnings
          }),
        ],
      },
    },
    plugins: [patchCssModules()],
    server: {
      port: 3001, // must be a port other than 5173
      host: true,
      watch: {
        usePolling: true,
        // leave default ignored (node_modules), or explicitly:
        ignored: ["**/node_modules/**"],
      },
    },
    build: {
      cssCodeSplit: true,
      sourcemap: true,
      emptyOutDir: true,
      outDir: "./dist",
      minify: mode === "production",
      lib: hasJsEntry
        ? {
            entry,
            formats: ["es"],
            fileName: "index",
          }
        : undefined,
      rollupOptions: {
        external,
        output: {
        assetFileNames: (assetInfo) =>
          assetInfo.name?.endsWith(".css")
            ? "index.css"
            : "[name][extname]",
        entryFileNames: "[name].js",
        chunkFileNames: "[name].js",
        },
      },
      chunkSizeWarningLimit: 5000, // Increase the limit to 1000 kB
    },
  };
});

