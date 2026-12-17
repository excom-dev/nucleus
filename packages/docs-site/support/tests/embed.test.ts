// The embed page (`/embed/<slug>`): one example's playground, framed by the blog.
import { describe, expect, it } from "@excom/nucleus-test";
import { readExampleApps } from "@excom/heft-rig/scripts/build-docs-index.mjs";
import { answerOf, rulesOf } from "@excom/vite-plugin-nucleus/host";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { exampleOf } from "../../example-routes";

const HERE = dirname(fileURLToPath(import.meta.url));
const PUBLIC = join(HERE, "../../public");
const REPO = join(HERE, "../../../..");
const FRAMERS = "frame-ancestors 'self' https://scripture.excom.dev";

/** The headers the host sends for `path`, by lower-cased name. */
const headersAt = async (path: string) =>
  Object.fromEntries((await answerOf(PUBLIC, { url: path })).headers);

describe("embed page", () => {
  it("embeds every example the site routes, read from the same routes", async () => {
    const examples = await readExampleApps(REPO);
    expect(examples.length).toBeGreaterThan(0);
    for (const { app, route } of examples) {
      expect(exampleOf(route.replace("/examples/", "")), route).toMatchObject({
        app,
        files: expect.stringMatching(/^html( \w+)*$/),
      });
    }
    expect(exampleOf("todos")).toEqual({ app: "todo-app", files: "html quark css" });
  });

  it("knows no other slug", () => {
    for (const slug of ["nope", "todo-app", "constructor", "__proto__", ""]) {
      expect(exampleOf(slug), slug).toBeUndefined();
    }
  });

  it("serves embed.html at /embed/<slug>", async () => {
    // public/ has no embed.html (the build adds it): the rewrite is what counts
    const { redirect } = await rulesOf(PUBLIC);
    expect(redirect("/embed/todos")).toEqual({ to: "/embed", status: 200 });
  });

  it("lets the blog frame the embed page and its preview, nothing else", async () => {
    for (const path of ["/embed/todos", "/sandbox/todo-app"]) {
      const headers = await headersAt(path);
      expect(headers["x-frame-options"], path).toBeUndefined();
      expect(headers["content-security-policy"], path).toBe(FRAMERS);
    }
    for (const path of ["/", "/examples/todos", "/docs/quick_start", "/embed", "/shell.js"]) {
      const headers = await headersAt(path);
      expect(headers["x-frame-options"], path).toBe("SAMEORIGIN");
      expect(headers["content-security-policy"], path).toBeUndefined();
    }
  });

  it("keeps the embed page out of search", async () => {
    expect((await headersAt("/embed/todos"))["x-robots-tag"]).toBe("noindex");
    expect((await headersAt("/examples/todos"))["x-robots-tag"]).toBeUndefined();
  });
});
