/**
 * The `create-nucleus` command (`npm create @excom/nucleus`): flags for
 * everything, a question for what is missing when it runs in a terminal,
 * the defaults otherwise; then the template is written and the next
 * commands printed for the package manager that ran it.
 */
import { checkFolder, scaffold, ScaffoldError, TEMPLATES } from "./scaffold.mjs";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";

const DEFAULT_DIR = "nucleus-app";
const DEFAULT_TEMPLATE = Object.keys(TEMPLATES)[0];
const DOCS = "https://nucleus.excom.dev/docs/quick_start";

/** The oldest Node the `vite` template's packages run on (their `engines`). */
const VITE_NODE = [24, 13];

const USAGE = "Usage: npm create @excom/nucleus [folder] -- [--template <name>]";

const HELP = `${USAGE}

Starts a Nucleus Stack project in [folder] (default: ${DEFAULT_DIR}), which
must be empty or missing. In a terminal it asks for what the command line
leaves out.

  -t, --template <name>  ${Object.entries(TEMPLATES)
    .map(([name, what], index) => `${name}: ${what}${index ? "" : " (default)"}`)
    .join("\n                         ")}
  -h, --help             print this help`;

/** A mistake on the command line: printed with the usage line. */
class UsageError extends ScaffoldError {}

/**
 * The command line as `{ dir?, template?, help }`. A `--` is dropped: `npm
 * create` takes it off the flags it passes on, but `npx` hands it over.
 */
export function parseArguments(args) {
  let parsed;
  try {
    parsed = parseArgs({
      args: args.filter((arg) => arg !== "--"),
      allowPositionals: true,
      options: { template: { type: "string", short: "t" }, help: { type: "boolean", short: "h" } },
    });
  } catch (error) {
    throw new UsageError(error.message);
  }
  const { positionals, values } = parsed;
  if (positionals.length > 1) throw new UsageError(`One folder, not ${positionals.length}: ${positionals.join(", ")}`);
  return { dir: positionals[0], template: values.template, help: values.help === true };
}

/**
 * The commands of the package manager that ran this one, from
 * `npm_config_user_agent` (`pnpm/9.12.0 npm/? node/v24.13.0 …`).
 *
 * @param {string} [userAgent]
 */
export function packageManager(userAgent = "") {
  const name = userAgent.split("/")[0];
  if (name === "pnpm") return { install: "pnpm install", run: (script) => `pnpm ${script}`, exec: "pnpm dlx" };
  if (name === "yarn") return { install: "yarn", run: (script) => `yarn ${script}`, exec: "npx" };
  if (name === "bun") return { install: "bun install", run: (script) => `bun run ${script}`, exec: "bunx" };
  return { install: "npm install", run: (script) => `npm run ${script}`, exec: "npx" };
}

/**
 * A folder as the person types it in a shell: as it is when it holds only
 * safe characters, else in single quotes (nothing expands in them), or in
 * double quotes for Windows.
 */
export const shellPath = (dir, platform = process.platform) => {
  if (/^[\w./~-]+$/.test(dir)) return dir;
  return platform === "win32" ? `"${dir}"` : `'${dir.replaceAll("'", "'\\''")}'`;
};

/** Lines aligned in two columns, indented by two spaces. */
const columns = (rows) => {
  const width = Math.max(...rows.map(([command]) => command.length));
  return rows.map(([command, note]) => (note ? `  ${command.padEnd(width)}   ${note}` : `  ${command}`));
};

/**
 * What to do next, as printed once the template is written.
 *
 * @param {{ dir: string, template: string, files: string[] }} created
 * @param {string} [userAgent]
 * @returns {string}
 */
export function nextSteps({ dir, template, files }, userAgent) {
  const pm = packageManager(userAgent);
  const folder = shellPath(dir);
  const cd = dir === "." ? [] : [[`cd ${folder}`]];
  const steps =
    template === "cdn"
      ? [
          `Created ${dir} from the cdn template: ${files.join(", ")}.`,
          "",
          ...columns([[`${pm.exec} serve ${folder}`, "serve the folder (any static server works)"]]),
        ]
      : [
          `Created ${dir} from the ${template} template.`,
          "",
          ...columns([
            ...cd,
            [pm.install],
            [pm.run("dev"), "start the dev server"],
            [pm.run("build"), "build into dist/ and prerender every route"],
            [pm.run("preview"), "serve dist/ as Cloudflare Workers static assets do"],
          ]),
        ];
  return [...steps, "", `Docs: ${DOCS}`].join("\n");
}

/** Whether `version` (`v24.13.0`) is at least `[major, minor]`. */
const atLeast = (version, [major, minor]) => {
  const [have, haveMinor] = version.replace(/^v/, "").split(".").map(Number);
  return have > major || (have === major && haveMinor >= minor);
};

/** Asks for the folder and the template the command line left out. */
async function ask({ dir, template }, { stdin, stdout }) {
  const prompt = createInterface({ input: stdin, output: stdout });
  // Ctrl+C, or the end of the input, cancels: nothing is written
  prompt.once("SIGINT", () => prompt.close());
  const closed = new Promise((_, reject) => prompt.once("close", () => reject(new ScaffoldError("Cancelled"))));
  closed.catch(() => {});
  const question = (text) => Promise.race([prompt.question(text), closed]);
  try {
    // a folder that cannot be written is refused before the template question
    if (dir) checkFolder(dir);
    let folder = dir;
    while (!folder) {
      const answer = (await question(`Project folder (${DEFAULT_DIR}): `)).trim() || DEFAULT_DIR;
      try {
        checkFolder(answer);
        folder = answer;
      } catch (error) {
        if (!(error instanceof ScaffoldError)) throw error;
        stdout.write(`${error.message}.\n`);
      }
    }
    let chosen = template;
    const names = Object.keys(TEMPLATES);
    if (!chosen) {
      stdout.write(`${names.map((name, index) => `  ${index + 1}. ${name}  ${TEMPLATES[name]}`).join("\n")}\n`);
    }
    while (!chosen) {
      const answer = (await question(`Template (${DEFAULT_TEMPLATE}): `)).trim() || DEFAULT_TEMPLATE;
      chosen = names.includes(answer) ? answer : names[Number(answer) - 1];
      if (!chosen) stdout.write(`Answer ${names.join(", ")} or 1 to ${names.length}.\n`);
    }
    return { dir: folder, template: chosen };
  } finally {
    prompt.close();
  }
}

/**
 * Runs the command and returns its exit code.
 *
 * @param {string[]} args
 * @param {{ stdin?: import("node:stream").Readable & { isTTY?: boolean }, stdout?: import("node:stream").Writable & { isTTY?: boolean }, stderr?: import("node:stream").Writable, env?: Record<string, string | undefined>, version?: string }} [io]
 *   the streams, environment and Node version it runs with (default: this process's)
 * @returns {Promise<number>}
 */
export async function main(args, io = {}) {
  const { stdin = process.stdin, stdout = process.stdout, stderr = process.stderr, env = process.env, version = process.version } = io;
  try {
    const options = parseArguments(args);
    if (options.help) {
      stdout.write(`${HELP}\n`);
      return 0;
    }
    if (options.template && !Object.hasOwn(TEMPLATES, options.template)) {
      throw new UsageError(`Unknown template "${options.template}": choose ${Object.keys(TEMPLATES).join(" or ")}`);
    }
    let { dir, template } = options;
    if (!dir || !template) {
      if (stdin.isTTY && stdout.isTTY) ({ dir, template } = await ask({ dir, template }, { stdin, stdout }));
      else {
        const defaulted = [!dir && `folder ${DEFAULT_DIR}`, !template && `the ${DEFAULT_TEMPLATE} template`].filter(Boolean);
        stdout.write(`No terminal to ask in: using ${defaulted.join(" and ")}.\n`);
        dir ??= DEFAULT_DIR;
        template ??= DEFAULT_TEMPLATE;
      }
    }
    const created = scaffold({ dir, template });
    stdout.write(`\n${nextSteps({ ...created, dir }, env.npm_config_user_agent)}\n`);
    if (template === "vite" && !atLeast(version, VITE_NODE)) {
      stdout.write(`\nThe vite template needs Node ${VITE_NODE.join(".")} or later; this is ${version}.\n`);
    }
    return 0;
  } catch (error) {
    if (!(error instanceof ScaffoldError)) throw error;
    stderr.write(`${error.message}${error instanceof UsageError ? `\n${USAGE}` : ""}\n`);
    return 1;
  }
}
