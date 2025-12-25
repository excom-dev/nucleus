import { defineConfig } from "vite";
import postcssPresetEnv from "postcss-preset-env";

// https://vitejs.dev/config/
export default defineConfig({
  test: {
    setupFiles: ["./src/common/test/setup.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "json-summary", "html"],
      reportsDirectory: "./coverage",
    },
    environment: "happy-dom",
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