import fs from "node:fs";

const inputPath = process.argv[2];
let inputArg = process.env.INPUT_JSON || process.argv.slice(2).join(" ");

if (inputPath && fs.existsSync(inputPath)) {
  inputArg = fs.readFileSync(inputPath, "utf8");
}

const rawInput = (inputArg || "").trim();
const changedProjects = JSON.parse(rawInput);

const rush = JSON.parse(fs.readFileSync("rush.json", "utf8"));
const matrix = [];

for (const entry of changedProjects) {
  const project = (rush.projects || []).find(
    (p) =>
      p.packageName === entry ||
      p.projectName === entry ||
      p.projectFolder === entry,
  );
  if (project?.projectFolder) {
    matrix.push({ packageName: project.packageName, projectFolder: project.projectFolder });
  }
}

process.stdout.write(JSON.stringify(matrix));
