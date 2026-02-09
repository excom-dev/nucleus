import fs from "node:fs";

const inputPath = process.argv[2];
let inputArg = process.env.INPUT_JSON || process.argv.slice(2).join(" ");

process.stderr.write(`inputPath=${inputPath}\n`);
process.stderr.write(`inputArg=${inputArg}\n`);

if (inputPath && fs.existsSync(inputPath)) {
  inputArg = fs.readFileSync(inputPath, "utf8");
  process.stderr.write(`inputArg2=${inputArg}\n`);
}
const rawInput = (inputArg || "").trim();
let changedProjects = [];

if (rawInput) {
  try {
    const parsed = JSON.parse(rawInput);
    if (Array.isArray(parsed)) {
      changedProjects = parsed;
    } else if (typeof parsed === "string") {
      const parsedAgain = JSON.parse(parsed);
      if (Array.isArray(parsedAgain)) {
        changedProjects = parsedAgain;
      }
    }
  } catch {
    let input = rawInput;
    while (
      (input.startsWith("'") && input.endsWith("'")) ||
      (input.startsWith('"') && input.endsWith('"'))
    ) {
      input = input.slice(1, -1).trim();
    }
    if (input.startsWith("[") && input.endsWith("]") && input.includes("@")) {
      const inner = input.slice(1, -1).trim();
      if (inner) {
        changedProjects = inner.split(",").map((value) => value.trim()).filter(Boolean);
      }
    }
    if (input.includes("[") && input.includes("]")) {
      input = input.slice(input.indexOf("["), input.lastIndexOf("]") + 1).trim();
    }
    try {
      const parsed = JSON.parse(input);
      if (Array.isArray(parsed)) {
        changedProjects = parsed;
      }
    } catch {
      changedProjects = input.split(/\s+/).filter(Boolean);
    }
  }
}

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

process.stderr.write(`changedProjectsCount=${changedProjects.length}\n`);
process.stderr.write(
  `changedProjectsFirst=${changedProjects.length ? changedProjects[0] : ""}\n`,
);
process.stdout.write(JSON.stringify(matrix));
