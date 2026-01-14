import react from "@vitejs/plugin-react";
import postcssPresetEnv from "postcss-preset-env";
import { defineConfig } from "vite";
import { patchCssModules } from "vite-css-modules";

export default defineConfig(({ mode }) => ({
  test: {
    setupFiles: ["./src/test/setup.ts"],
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
  plugins: [patchCssModules(), react()],
  server: {
    port: 3001, // must be a port other than 5173
    host: true,
    watch: {
      usePolling: true,
      // leave default ignored (node_modules), or explicitly:
      ignored: ["**/node_modules/**"],
    },
  },
  // If you DO want to prebundle specific workspace pkgs for HMR, list them here:
  // optimizeDeps: { include: ['@excom-dev/nucleus'] },
  build: {
    sourcemap: true,
    emptyOutDir: false,
    outDir: "./dist",
    minify: mode === "production",
    rollupOptions: {
      output: {
        assetFileNames: "[ext]/[name][extname]",
        chunkFileNames: "chunks/[name].[hash].js",
        entryFileNames: "index.js",
      },
      // ???
      external: ["@excom-dev/nucleus"],
    },
    chunkSizeWarningLimit: 5000, // Increase the limit to 1000 kB
  },
}));
