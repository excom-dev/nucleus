import postcssPresetEnv from "postcss-preset-env";
import { existsSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vite";
import { patchCssModules } from "vite-css-modules";
import postcssMixins from "postcss-mixins";
import { transform } from "esbuild";

export default defineConfig(({ mode }) => {

});
