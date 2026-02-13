const fileEntries = Object.entries(
  await import.meta.glob("./components/**/demo.html", {
    query: "?raw",
    import: "default",
  })
);

// e.g. {"super-form": "<div>...</div>"}
const files: Record<string, string> = (
  await Promise.all(
    fileEntries.map(async ([filePath, file]) => [
      filePath.replace("./components/", "").replace("/demo.html", ""),
      await file(),
    ])
  )
).reduce((acc, [name, html]) => {
  acc[name as string] = html;
  return acc;
}, {});

export const getFileNames = () => Object.keys(files);

export const getFileEntries = () => Object.entries(files);
