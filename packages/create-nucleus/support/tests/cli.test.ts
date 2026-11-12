import { main } from "../../index.mjs";
import { nextSteps, packageManager, parseArguments, shellPath } from "../../src/cli.mjs";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
} from "@excom/nucleus-test";
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  realpathSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PassThrough } from "node:stream";

/** Streams for one run: stdin to answer from, stdout / stderr read back; `tty` makes both a terminal. */
const terminal = ({ tty = false, answers = [] as string[] } = {}) => {
  const stdin = Object.assign(new PassThrough(), { isTTY: tty });
  const stdout = Object.assign(new PassThrough(), { isTTY: tty });
  const stderr = new PassThrough();
  let out = "";
  let err = "";
  stdout.on("data", (chunk) => {
    out += chunk;
    // answer each question as it is asked
    if (/: $/.test(String(chunk)) && answers.length)
      stdin.write(`${answers.shift()}\n`);
  });
  stderr.on("data", (chunk) => (err += chunk));
  return {
    io: { stdin, stdout, stderr, env: {}, version: "v24.13.0" },
    stdin,
    out: () => out,
    err: () => err,
  };
};

describe("main", () => {
  let tmp: string;
  const cwd = process.cwd();
  beforeAll(() => {
    tmp = mkdtempSync(path.join(realpathSync(tmpdir()), "create-nucleus-cli-"));
  });
  afterEach(() => process.chdir(cwd));
  afterAll(() => rmSync(tmp, { recursive: true, force: true }));

  it("writes the folder and template the command line names, then prints the next steps", async () => {
    const run = terminal();
    expect(
      await main([path.join(tmp, "flags"), "--template", "cdn"], run.io)
    ).toBe(0);
    expect(readdirSync(path.join(tmp, "flags")).sort()).toEqual([
      "favicon.ico",
      "index.html",
      "mock-api",
      "service-worker.js",
      "todo-app.css",
      "todo-app.quark",
    ]);
    expect(run.out()).toContain(
      "from the cdn template: favicon.ico, index.html, mock-api/mock-api.quark, mock-api/register.js, mock-api/worker.js, service-worker.js, todo-app.css, todo-app.quark."
    );
    expect(run.err()).toBe("");
  });

  it("takes the defaults without a terminal, and says which", async () => {
    process.chdir(tmp);
    const run = terminal();
    expect(await main([], run.io)).toBe(0);
    expect(run.out()).toMatch(
      /^No terminal to ask in: using folder nucleus-app and the vite template\.\n/
    );
    expect(existsSync(path.join(tmp, "nucleus-app/prerender.config.js"))).toBe(
      true
    );
    const named = terminal();
    expect(await main(["-t", "cdn", "both-named"], named.io)).toBe(0);
    expect(named.out()).not.toContain("No terminal");
  });

  it("asks for what is missing in a terminal, by name or number, again on a wrong answer", async () => {
    const run = terminal({
      tty: true,
      answers: [path.join(tmp, "asked"), "react", "2"],
    });
    expect(await main([], run.io)).toBe(0);
    expect(run.out()).toContain("Project folder (nucleus-app): ");
    expect(run.out()).toContain("  1. vite  a routed app");
    expect(run.out()).toContain("Answer vite, cdn or 1 to 2.");
    expect(readdirSync(path.join(tmp, "asked"))).toContain("todo-app.quark");

    process.chdir(tmp);
    const defaults = terminal({ tty: true, answers: ["", ""] });
    expect(await main(["asked-defaults"], defaults.io)).toBe(0);
    expect(defaults.out()).not.toContain("Project folder");
    expect(existsSync(path.join(tmp, "asked-defaults/vite.config.js"))).toBe(
      true
    );
  });

  it("asks for the folder again when it cannot be written, and refuses a named one before the template question", async () => {
    const taken = path.join(tmp, "flags");
    const run = terminal({ tty: true, answers: [taken, path.join(tmp, "second-try"), "vite"] });
    expect(await main([], run.io)).toBe(0);
    expect(run.out()).toContain(`${taken} is not empty: choose another folder.\n`);
    expect(existsSync(path.join(tmp, "second-try/vite.config.js"))).toBe(true);

    const named = terminal({ tty: true });
    expect(await main([taken], named.io)).toBe(1);
    expect(named.out()).not.toContain("Template");
    expect(named.err()).toBe(`${taken} is not empty: choose another folder\n`);
  });

  it("stops on Ctrl+C, or when the input ends before an answer", async () => {
    for (const cancel of ["\x03", null]) {
      const run = terminal({ tty: true });
      const done = main([path.join(tmp, "cancelled")], run.io);
      if (cancel) run.stdin.write(cancel);
      else run.stdin.end();
      expect(await done).toBe(1);
      expect(run.err()).toBe("Cancelled\n");
    }
    expect(existsSync(path.join(tmp, "cancelled"))).toBe(false);
  });

  it("prints help, and the usage line with a mistake on the command line", async () => {
    const help = terminal();
    expect(await main(["--help"], help.io)).toBe(0);
    expect(help.out()).toContain(
      "-t, --template <name>  vite: a routed app, built with Vite and prerendered (default)"
    );

    for (const args of [["--template", "react"], ["a", "b"], ["--force"]]) {
      const run = terminal();
      expect(await main(args, run.io)).toBe(1);
      expect(run.err()).toMatch(
        /\nUsage: npm create @excom\/nucleus \[folder\] -- \[--template <name>\]\n$/
      );
    }
  });

  it("refuses a folder that is not empty, without the usage line", async () => {
    const run = terminal();
    expect(await main([path.join(tmp, "flags"), "-t", "cdn"], run.io)).toBe(1);
    expect(run.err()).toBe(
      `${path.join(tmp, "flags")} is not empty: choose another folder\n`
    );
  });

  it("says when Node is too old for the vite template", async () => {
    const run = terminal();
    run.io.version = "v22.12.0";
    expect(await main([path.join(tmp, "old-node"), "-t", "vite"], run.io)).toBe(
      0
    );
    expect(run.out()).toContain(
      "The vite template needs Node 24.13 or later; this is v22.12.0."
    );
    const newer = terminal();
    newer.io.version = "v25.0.0";
    expect(
      await main([path.join(tmp, "new-node"), "-t", "vite"], newer.io)
    ).toBe(0);
    expect(newer.out()).not.toContain("needs Node");
  });

  it("rethrows what is not the person's mistake", async () => {
    const run = terminal();
    const stdout = Object.assign(new PassThrough(), {
      write() {
        throw new Error("broken pipe");
      },
    });
    await expect(main(["--help"], { ...run.io, stdout })).rejects.toThrow(
      "broken pipe"
    );
  });
});

describe("the create-nucleus command", () => {
  it("runs main with its arguments and exits with its code", () => {
    const bin = path.resolve(import.meta.dirname, "../../create-nucleus.mjs");
    const help = spawnSync(process.execPath, [bin, "--help"], {
      encoding: "utf8",
    });
    expect([help.status, help.stdout]).toEqual([
      0,
      expect.stringMatching(/^Usage: npm create @excom\/nucleus/),
    ]);
    expect(
      spawnSync(process.execPath, [bin, "--template", "react"], {
        encoding: "utf8",
      }).status
    ).toBe(1);
  });
});

describe("parseArguments", () => {
  it("reads a folder, a template and help", () => {
    expect(parseArguments(["app", "-t", "cdn"])).toEqual({
      dir: "app",
      template: "cdn",
      help: false,
    });
    expect(parseArguments(["-h"])).toEqual({
      dir: undefined,
      template: undefined,
      help: true,
    });
  });

  it("drops a `--` that npx hands over", () => {
    expect(parseArguments(["app", "--", "--template", "cdn"])).toEqual({
      dir: "app",
      template: "cdn",
      help: false,
    });
  });
});

describe("shellPath", () => {
  it("quotes a folder only when it must, so nothing in it expands", () => {
    expect(shellPath("my-app/v1.2")).toBe("my-app/v1.2");
    expect(shellPath("my $app", "darwin")).toBe("'my $app'");
    expect(shellPath("it's", "linux")).toBe("'it'\\''s'");
    expect(shellPath("my app", "win32")).toBe('"my app"');
  });
});

describe("nextSteps", () => {
  const vite = { dir: "my app", template: "vite", files: [] };

  it("names the commands of the package manager that ran it", () => {
    expect(nextSteps(vite)).toBe(
      [
        "Created my app from the vite template.",
        "",
        "  cd 'my app'",
        "  npm install",
        "  npm run dev       start the dev server",
        "  npm run build     build into dist/ and prerender every route",
        "  npm run preview   serve dist/ as Cloudflare Workers static assets do",
        "",
        "Docs: https://nucleus.excom.dev/docs/quick_start",
      ].join("\n")
    );
    expect(
      nextSteps({ ...vite, dir: "." }, "pnpm/10.26.2 npm/? node/v24.13.0")
    ).not.toContain("cd ");
    expect(
      nextSteps(
        { dir: "page", template: "cdn", files: ["index.html"] },
        "bun/1.3.0"
      )
    ).toContain(
      "  bunx serve page   serve the folder (any static server works)"
    );
  });

  it("knows npm, pnpm, yarn and bun", () => {
    expect(packageManager("pnpm/10.26.2 npm/? node/v24.13.0").run("dev")).toBe(
      "pnpm dev"
    );
    expect(packageManager("yarn/1.22.22 npm/? node/v24.13.0")).toMatchObject({
      install: "yarn",
      exec: "npx",
    });
    expect(packageManager("bun/1.3.0").run("build")).toBe("bun run build");
    expect(packageManager(undefined)).toMatchObject({
      install: "npm install",
      exec: "npx",
    });
  });
});
