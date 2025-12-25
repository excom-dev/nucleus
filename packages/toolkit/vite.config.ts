import { defineConfig } from "vite";
import path from "path";
import postcssPresetEnv from "postcss-preset-env";

export default defineConfig({
  server: {
    port: 5173,
    host: true,
    // leave default ignored (node_modules), or explicitly:
    watch: { ignored: ['**/node_modules/**'] },
  },
  // If you DO want to prebundle specific workspace pkgs for HMR, list them here:
  // optimizeDeps: { include: ['@excom-dev/nucleus'] },
  build: {
    sourcemap: true,
    outDir: "./dist",
    lib: {
      entry: path.resolve(__dirname, 'elements.ts'),
      name: 'toolkit',
      fileName: (format) => `toolkit.${format}.js`
    },
    rollupOptions: {
      external: ['@excom-dev/nucleus']
    }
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
});