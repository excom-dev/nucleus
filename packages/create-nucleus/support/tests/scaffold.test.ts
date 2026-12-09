import {
  scaffold,
  ScaffoldError,
  stackVersions,
  TEMPLATES,
} from "../../index.mjs";
import { checkFolder, packageName, workerName } from "../../src/scaffold.mjs";
import { afterAll, beforeAll, describe, expect, it } from "@excom/nucleus-test";
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const PACKAGE = path.resolve(import.meta.dirname, "../..");
const VERSIONS = {
  "@excom/nucleus-kit": "^9.8.7",
  "@excom/nucleus-ssr": "^1.2.3",
  "@excom/vite-plugin-nucleus": "^4.5.6",
};

const read = (dir: string, file: string) =>
  readFileSync(path.join(dir, file), "utf8");

/** Every file under `dir`, relative, with `/`. */
const filesOf = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      path
        .relative(dir, path.join(entry.parentPath, entry.name))
        .split(path.sep)
        .join("/")
    )
    .sort();

describe("scaffold", () => {
  let tmp: string;
  beforeAll(() => {
    tmp = mkdtempSync(path.join(realpathSync(tmpdir()), "create-nucleus-"));
  });
  afterAll(() => rmSync(tmp, { recursive: true, force: true }));

  it("writes the vite template: .gitignore, the project's name, the stack's versions, no region markers", () => {
    const dir = path.join(tmp, "My App");
    const created = scaffold({ dir, versions: VERSIONS });
    expect(created).toEqual({
      dir,
      name: "my-app",
      template: "vite",
      files: filesOf(dir),
    });
    expect(created.files).toContain(".gitignore");
    expect(created.files).not.toContain("_gitignore");
    expect(created.files).toEqual(
      expect.arrayContaining([
        "index.html",
        "prerender.config.js",
        "public/favicon.ico",
        "public/views/home/home.quark",
      ])
    );
    // a binary file is copied as it is, never read as text
    expect(readFileSync(path.join(dir, "public/favicon.ico"))).toEqual(
      readFileSync(path.join(PACKAGE, "templates/vite/public/favicon.ico"))
    );

    const manifest = JSON.parse(read(dir, "package.json"));
    expect(manifest.name).toBe("my-app");
    expect(manifest.dependencies).toEqual({ "@excom/nucleus-kit": "^9.8.7" });
    expect(manifest.devDependencies).toEqual({
      "@excom/nucleus-ssr": "^1.2.3",
      "@excom/vite-plugin-nucleus": "^4.5.6",
      vite: "^8.3.0",
    });
    expect(read(dir, "wrangler.jsonc")).toContain('"name": "my-app"');
    for (const file of created.files)
      expect(read(dir, file)).not.toMatch(/#(end)?region/);
  });

  it("writes the cdn template with the kit's URLs pinned to its version", () => {
    const dir = path.join(tmp, "page");
    const created = scaffold({ dir, template: "cdn", versions: VERSIONS });
    expect(created.files).toEqual([
      "favicon.ico",
      "index.html",
      "mock-api/mock-api.quark",
      "mock-api/register.js",
      "mock-api/worker.js",
      "service-worker.js",
      "todo-app.css",
      "todo-app.quark",
    ]);
    expect(readFileSync(path.join(dir, "favicon.ico"))).toEqual(
      readFileSync(path.join(PACKAGE, "templates/cdn/favicon.ico"))
    );
    const page = read(dir, "index.html");
    expect(page).toContain(
      'href="https://unpkg.com/@excom/nucleus-kit@9.8.7/dist/basic.min.css"'
    );
    expect(page).toContain(
      'src="https://unpkg.com/@excom/nucleus-kit@9.8.7/dist/index.umd.min.js"'
    );
    expect(page).not.toContain("<!--");
    expect(read(dir, "todo-app.quark")).toBe(
      read(path.join(PACKAGE, "templates/cdn"), "todo-app.quark")
    );
  });

  it("writes into an empty folder or one holding only .git, and refuses any other", () => {
    const empty = path.join(tmp, "empty");
    mkdirSync(path.join(empty, ".git"), { recursive: true });
    expect(
      scaffold({ dir: empty, template: "cdn", versions: VERSIONS }).files
    ).toHaveLength(8);
    const taken = path.join(tmp, "taken");
    mkdirSync(taken);
    writeFileSync(path.join(taken, "notes.txt"), "mine");
    expect(() => scaffold({ dir: taken, versions: VERSIONS })).toThrow(
      new ScaffoldError(`${taken} is not empty: choose another folder`)
    );
    expect(readdirSync(taken)).toEqual(["notes.txt"]);
  });

  it("refuses a file as the folder, and writes the Worker's name to wrangler.jsonc", () => {
    const file = path.join(tmp, "a-file");
    writeFileSync(file, "x");
    expect(() => checkFolder(file)).toThrow(`${file} is a file: choose a folder`);
    const dir = path.join(tmp, "my.app");
    scaffold({ dir, versions: VERSIONS });
    expect(read(dir, "wrangler.jsonc")).toContain('"name": "my-app"');
    expect(JSON.parse(read(dir, "package.json")).name).toBe("my.app");
  });

  it("refuses a template it does not have", () => {
    expect(() =>
      scaffold({
        dir: path.join(tmp, "x"),
        template: "react" as "vite",
        versions: VERSIONS,
      })
    ).toThrow('Unknown template "react": choose vite or cdn');
  });

  it("lists the templates, the default first", () => {
    expect(Object.keys(TEMPLATES)).toEqual(["vite", "cdn"]);
  });
});

describe("stackVersions", () => {
  it("reads each workspace link's version here", () => {
    const kit = JSON.parse(
      readFileSync(
        path.join(PACKAGE, "node_modules/@excom/nucleus-kit/package.json"),
        "utf8"
      )
    );
    expect(stackVersions()).toMatchObject({
      "@excom/nucleus-kit": `^${kit.version}`,
    });
    expect(Object.keys(stackVersions())).toEqual(Object.keys(VERSIONS));
  });

  it("takes the ranges of a published manifest as they are, and names one it lacks", () => {
    const root = mkdtempSync(
      path.join(realpathSync(tmpdir()), "create-nucleus-manifest-")
    );
    writeFileSync(
      path.join(root, "package.json"),
      JSON.stringify({ devDependencies: VERSIONS })
    );
    expect(stackVersions(root)).toEqual(VERSIONS);
    writeFileSync(
      path.join(root, "package.json"),
      JSON.stringify({ devDependencies: { "@excom/nucleus-kit": "^1.0.0" } })
    );
    expect(() => stackVersions(root)).toThrow(
      "create-nucleus: its manifest names no version of @excom/nucleus-ssr"
    );
    rmSync(root, { recursive: true, force: true });
  });
});

describe("packageName", () => {
  it("makes a package name of the folder's", () => {
    expect(packageName("/a/My Cool App!")).toBe("my-cool-app");
    expect(packageName("./_private.site")).toBe("private.site");
    expect(packageName("/a/!!!")).toBe("nucleus-app");
    expect(packageName("/a/Ünïcödé Café")).toBe("unicode-cafe");
    expect(packageName(`/a/${"x".repeat(300)}`)).toHaveLength(214);
  });

  it("makes a Worker name of the package's", () => {
    expect(workerName("my.app_v2")).toBe("my-app-v2");
    expect(workerName("x".repeat(80))).toHaveLength(63);
    expect(workerName("...")).toBe("nucleus-app");
  });
});
