import { defineConfig } from "wxt";

export default defineConfig({
  manifest: {
    name: "Nucleusstack DevTools",
    description:
      "Elements Lifecycle sidebar — Nucleusstack lifecycle publications for the selected element",
  },
  webExt: {
    startUrls: ["http://localhost:5173/"],
  },
});
