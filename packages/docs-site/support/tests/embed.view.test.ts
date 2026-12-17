// embed.html's sheet: the route's slug picks the example the playground mounts.
import "@excom/quark-sheet";
import "@excom/spa-route";
import {
  afterEach,
  describe,
  expect,
  it,
  readFileRelative,
  vi,
} from "@excom/nucleus-test";
import { Quark } from "@excom/quark";
import { flush } from "@excom/quark/support/tests/view-helpers";
import { exampleOf } from "../../example-routes";

// `<link>`s are dropped: happy-dom would try to fetch them while parsing.
const page = new DOMParser().parseFromString(
  readFileRelative(import.meta.url, "../../embed.html").replace(
    /<link[\s\S]*?>/g,
    ""
  ),
  "text/html"
);

const originalLoader = Quark.moduleLoader;

/**
 * The page's body at `/embed/<slug>`: its sheet and route, the route rendering
 * its template. include-content is not defined: the playground never loads.
 */
const mount = async (slug: string) => {
  history.replaceState(null, "", `/embed/${slug}`);
  Quark.moduleLoader = async () => ({ exampleOf, copySource: () => {} });
  // stands in for the body: a sheet scoped to happy-dom's body does not run
  const host = document.createElement("div");
  host.innerHTML = page.body.innerHTML;
  document.body.append(host);
  const route = host.querySelector("spa-route")!;
  // the sheet has run once the route says either way
  await vi.waitFor(() =>
    expect(
      route.matches("[data-is-unknown]") ||
        route.querySelector(":scope > include-content[data-app]")
    ).toBeTruthy()
  );
  await flush();
  return {
    route,
    playground: route.querySelector(":scope > include-content")!,
    note: host.querySelector(':scope > [role="note"]')!,
  };
};

describe("embed page", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    Quark.moduleLoader = originalLoader;
  });

  it("mounts the slug's example as the mini playground", async () => {
    const { route, playground } = await mount("circle-drawer");
    expect(playground.getAttribute("template-ref")).toBe("/views/live-app/live-app.html");
    expect(playground.getAttribute("data-app")).toBe("circle-drawer-app");
    expect(playground.getAttribute("data-files")).toBe("html quark js css");
    expect(playground.hasAttribute("data-mini")).toBe(true);
    expect(playground.hasAttribute("is-active")).toBe(true);
    expect(route.hasAttribute("data-is-unknown")).toBe(false);
  });

  it("says so for a slug no example has, and mounts nothing", async () => {
    const { route, playground, note } = await mount("todo-app");
    expect(route.hasAttribute("data-is-unknown")).toBe(true);
    expect(note.textContent).toBe("No such example.");
    expect(playground.hasAttribute("data-app")).toBe(false);
    expect(playground.hasAttribute("is-active")).toBe(false);
  });
});
