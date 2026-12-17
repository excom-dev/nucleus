import "@excom/provider-fetch";
import "@excom/quark-sheet";
import {
  afterEach,
  describe,
  expect,
  it,
  readFileRelative,
  vi,
  waitForEvent,
} from "@excom/nucleus-test";
import { flush } from "@excom/quark/support/tests/view-helpers";

const shell = readFileRelative(import.meta.url, "../../index.html");
const page = new DOMParser().parseFromString(
  shell.replace(/<link[\s\S]*?>/g, ""),
  "text/html"
);

/** A rule of the shell sheet, braces balanced. */
const shellRule = (selector: string) => {
  const start = shell.indexOf(`${selector} {`);
  let depth = 0;
  for (let i = shell.indexOf("{", start); start >= 0 && i < shell.length; i++) {
    depth += shell[i] === "{" ? 1 : shell[i] === "}" ? -1 : 0;
    if (!depth) return shell.slice(start, i + 1);
  }
  throw new Error(`index.html has no ${selector} rule`);
};

const LIST = "https://scripture.excom.dev/api/posts?limit=5";
const group = () =>
  page
    .querySelector<HTMLTemplateElement>("#template-site-nav")!
    .content.querySelector("details[bind-blog]")!;

describe("the blog group of the site nav", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("is closed, out of the prerender, and holds no fetched items", () => {
    const blog = group();
    expect(blog.hasAttribute("open")).toBe(false);
    expect(blog.hasAttribute("no-ssr")).toBe(true);
    expect(blog.querySelector("provider-fetch")!.getAttribute("api-url")).toBeNull();
    expect(blog.querySelector("li a")).toBeNull();
    expect(blog.querySelector("ul > template")).not.toBeNull();
    expect(blog.querySelector(':scope > a')!.getAttribute("href")).toBe(
      "https://scripture.excom.dev"
    );
  });

  it("fetches the newest posts, without credentials, on first open only", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            posts: [
              { slug: "one", title: "First post" },
              { slug: "two", title: "Second post" },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        )
    );
    const host = document.createElement("div");
    host.innerHTML = `<quark-sheet></quark-sheet>${group().outerHTML}`;
    host.querySelector("quark-sheet")!.textContent = [
      shellRule("[bind-blog]:is([open], :has(> provider-fetch[did-load])) > provider-fetch"),
      shellRule("[bind-blog] > provider-fetch[did-load]"),
    ].join("\n");
    document.body.append(host);
    const blog = host.querySelector<HTMLDetailsElement>("details")!;
    const provider = blog.querySelector("provider-fetch")!;
    for (let i = 0; i < 3; i++) await flush();
    expect(fetchMock).not.toHaveBeenCalled();

    const loaded = waitForEvent(provider, "provider-fetch-success");
    blog.open = true;
    await loaded;
    for (let i = 0; i < 6; i++) await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(LIST);
    // the default `same-origin`: a cross-origin request carries no cookies
    expect(init.credentials).toBe("same-origin");
    expect(
      [...blog.querySelectorAll("li a")].map((a) => [
        a.textContent,
        a.getAttribute("href"),
      ])
    ).toEqual([
      ["First post", "https://scripture.excom.dev/posts/one"],
      ["Second post", "https://scripture.excom.dev/posts/two"],
    ]);

    // closing and opening again does not fetch again
    blog.open = false;
    await flush();
    blog.open = true;
    for (let i = 0; i < 4; i++) await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
