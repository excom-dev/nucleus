import { defineConfig } from "vitest/config";
import { createRigViteConfig } from "./vite-config.mjs";

export default defineConfig({
  ...createRigViteConfig({
    mode: "test",
    root: process.cwd(),
    entry: undefined,
  }),
});
