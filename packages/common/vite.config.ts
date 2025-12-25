import { defineConfig } from "vite";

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
});