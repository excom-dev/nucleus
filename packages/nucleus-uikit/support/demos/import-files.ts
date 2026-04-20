// @ts-ignore
const globResult = import.meta.glob(
  "../../node_modules/@excom-dev/**/support/demos/index.html",
  {
    query: "?raw",
    import: "default",
    eager: true,
  },
) as Record<string, string>;

// e.g. {"super-form": "<div>...</div>"}
const files: Record<string, string> = Object.fromEntries(
  Object.entries(globResult).map(([filePath, html]) => [
    filePath.split("../../node_modules/@excom-dev/")[1].split("/")[0],
    html,
  ]),
);

export const getFileNames = () => Object.keys(files);

export const getFileEntries = () => Object.entries(files);
