import {
  afterEach,
  beforeEach,
  click,
  describe,
  expect,
  it,
  vi,
  wait,
} from "@excom/nucleus-test";
import "../../index";
import { resetRouter } from "../../testing";
import { kitRouter } from "@excom/kit-router";

const router = kitRouter as unknown as { routes: unknown[] };

const mount = (html: string) => {
  document.body.innerHTML = html;
  return Array.from(document.querySelectorAll("spa-a"));
};
const anchorOf = (link: Element) => link.querySelector("a")!;

/** Clicks `target`; reports whether `spa-a` claimed it, then stops the browser's own navigation. */
const clickClaimed = (target: Element, init?: MouseEventInit) => {
  let claimed = false;
  const settle = (e: Event) => {
    claimed = e.defaultPrevented;
    e.preventDefault();
  };
  document.addEventListener("click", settle, { once: true });
  click(target, init);
  return claimed;
};

describe("spa-a link", () => {
  beforeEach(() => resetRouter());
  afterEach(() => {
    document.body.innerHTML = "";
    router.routes = [];
    vi.restoreAllMocks();
    resetRouter();
  });

  it("routes a plain primary click and cancels the browser's navigation", () => {
    const [link] = mount(`<spa-a><a href="/a?x=1#h">A</a></spa-a>`);
    const push = vi.spyOn(kitRouter, "pushState");

    expect(click(anchorOf(link))).toBe(false);
    expect(push).toHaveBeenCalledWith(
      expect.objectContaining({ url: "/a?x=1#h" })
    );
    expect(location.pathname + location.search + location.hash).toBe(
      "/a?x=1#h"
    );
  });

  it("routes a synthetic click (Quark `@dispatch click`)", () => {
    const [link] = mount(`<spa-a><a href="/b">B</a></spa-a>`);
    anchorOf(link).dispatchEvent(
      new CustomEvent("click", { bubbles: true, cancelable: true })
    );
    expect(location.pathname).toBe("/b");
  });

  it.each<[string, string, MouseEventInit?]>([
    ["ctrl", "", { ctrlKey: true }],
    ["meta", "", { metaKey: true }],
    ["shift", "", { shiftKey: true }],
    ["alt", "", { altKey: true }],
    ["middle button", "", { button: 1 }],
    ["target=_blank", ` target="_blank"`],
    ["download", " download"],
  ])("leaves a %s click to the browser", (_, attrs, init) => {
    const [link] = mount(`<spa-a><a href="/a"${attrs}>A</a></spa-a>`);
    const push = vi.spyOn(kitRouter, "pushState");

    expect(clickClaimed(anchorOf(link), init)).toBe(false);
    expect(push).not.toHaveBeenCalled();
  });

  it("leaves cross-origin and already-canceled clicks alone", () => {
    const [external, canceled] = mount(`
      <spa-a><a href="https://elsewhere.example/a">Away</a></spa-a>
      <spa-a><a href="/a">A</a></spa-a>
    `);
    const push = vi.spyOn(kitRouter, "pushState");
    anchorOf(canceled).addEventListener("click", (e) => e.preventDefault());

    expect(clickClaimed(anchorOf(external))).toBe(false);
    click(anchorOf(canceled));
    expect(push).not.toHaveBeenCalled();
  });

  it("routes a click on the anchor's content and _self target", () => {
    const [link] = mount(
      `<spa-a><a href="/a" target="_self"><span>A</span></a></spa-a>`
    );
    expect(click(link.querySelector("span")!)).toBe(false);
    expect(location.pathname).toBe("/a");
  });

  it("matches route-href while navigating to the anchor's href", async () => {
    const [layout, exact] = mount(`
      <spa-a route-href="/users" match-nested><a href="/users/42">42</a></spa-a>
      <spa-a><a href="/users/42">42</a></spa-a>
    `);

    click(anchorOf(layout));
    await wait(0);
    expect(location.pathname).toBe("/users/42");
    expect([layout.isActive, exact.isActive]).toEqual([true, true]);

    kitRouter.pushState({ url: "/users/7" });
    await wait(0);
    expect([layout.isActive, exact.isActive]).toEqual([true, false]);
  });

  it("marks the active anchor aria-current=page", async () => {
    const [a, b] = mount(`
      <spa-a><a href="/a">A</a></spa-a>
      <spa-a><a href="/b">B</a></spa-a>
    `);
    click(anchorOf(a));
    await wait(0);
    expect(anchorOf(a).getAttribute("aria-current")).toBe("page");
    expect(anchorOf(b).hasAttribute("aria-current")).toBe(false);

    click(anchorOf(b));
    await wait(0);
    expect(anchorOf(a).hasAttribute("aria-current")).toBe(false);
    expect(anchorOf(b).getAttribute("aria-current")).toBe("page");
  });

  it("follows an href bound after mount", async () => {
    const [link] = mount(`<spa-a><a>Home</a></spa-a>`);
    await wait(0);
    expect(link.isActive).toBe(false);
    expect(link.routeInstance).toBeNull();

    // e.g. Quark `a { href: … }` on a stamped template
    anchorOf(link).setAttribute("href", "/");
    await wait(0);
    expect(link.isActive).toBe(true);
    expect(anchorOf(link).getAttribute("aria-current")).toBe("page");
  });

  it("re-reads an anchor that replaced the old one", async () => {
    const [link] = mount(`<spa-a><a href="/a">A</a></spa-a>`);
    await wait(0);
    link.innerHTML = `<a href="/">Home</a>`;
    await wait(0);
    expect(link.isActive).toBe(true);
    expect(anchorOf(link).getAttribute("aria-current")).toBe("page");

    click(anchorOf(link));
    expect(location.pathname).toBe("/");
  });

  it("keeps its observer across a move and releases it on removal", async () => {
    const observe = vi.spyOn(MutationObserver.prototype, "observe");
    const disconnect = vi.spyOn(MutationObserver.prototype, "disconnect");
    const [link] = mount(`<spa-a><a href="/a">A</a></spa-a>`);
    await wait(0);
    const calls = observe.mock.calls.length;

    link.remove();
    document.body.append(link);
    await wait(0);
    expect(observe.mock.calls.length).toBe(calls);
    expect(disconnect).not.toHaveBeenCalled();

    link.remove();
    await wait(0);
    expect(disconnect).toHaveBeenCalledTimes(1);
    expect(link._observer).toBeNull();
  });

  it("re-registers its anchor's route on a real reconnect", async () => {
    const [link] = mount(`<spa-a><a href="/a">A</a></spa-a>`);
    await wait(0);
    link.remove();
    await wait(0);
    expect(link.routeInstance).toBeNull();

    document.body.append(link);
    await wait(0);
    expect(link.routeInstance).not.toBeNull();
    kitRouter.pushState({ url: "/a" });
    await wait(0);
    expect(link.isActive).toBe(true);
  });

  it("leaves a click beside the anchor alone", () => {
    const [link] = mount(
      `<spa-a><a href="/a">A</a><span>not the link</span></spa-a>`
    );
    const push = vi.spyOn(kitRouter, "pushState");
    expect(clickClaimed(link.querySelector("span")!)).toBe(false);
    expect(push).not.toHaveBeenCalled();
  });

  it("leaves an in-page #fragment link to the browser", async () => {
    const [link] = mount(`<spa-a><a href="#top">Top</a></spa-a>`);
    const push = vi.spyOn(kitRouter, "pushState");
    await wait(0);
    expect(clickClaimed(anchorOf(link))).toBe(false);
    expect(push).not.toHaveBeenCalled();
    expect(link.routeInstance).toBeNull();
  });

  it.each([
    ["/c++", "/c++"],
    ["/shop?q=(", "/shop?q=("],
    ["/a.b/:x/*", "/a.b/:x/*"],
  ])("matches the href %s literally", async (href, url) => {
    const [link] = mount(`<spa-a><a href="${href}">L</a></spa-a>`);
    await wait(0);
    const route = link.routeInstance!;
    const { pathname } = new URL(url, location.origin);
    expect(route.match(decodeURI(pathname)).match).not.toBeNull();
    expect(route.match("/aXb/1/2").match).toBeNull();
    kitRouter.pushState({ url });
    await wait(0);
    expect(link.isActive).toBe(true);
    // a placeholder / wildcard / any-char reading would match these
    kitRouter.pushState({ url: href.includes(":") ? "/aXb/1/2" : "/c" });
    await wait(0);
    expect(link.isActive).toBe(false);
  });

  it("re-registers once when match-nested toggles", async () => {
    const [link] = mount(`<spa-a><a href="/a">A</a></spa-a>`);
    await wait(0);
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    link.matchNested = true;
    await wait(0);
    link.matchNested = false;
    await wait(0);
    expect(errors).not.toHaveBeenCalled();
    expect(router.routes).toHaveLength(1);
    kitRouter.pushState({ url: "/a" });
    await wait(0);
    expect(link.isActive).toBe(true);
  });

  it("swaps between route-href and the anchor's path as its route", async () => {
    const [link] = mount(
      `<spa-a route-href="/other"><a href="/a">A</a></spa-a>`
    );
    await wait(0);
    const keys = () =>
      (router.routes as Array<{ key: unknown }>).map((r) => String(r.key));
    expect(keys()).toEqual(["/other"]);

    link.removeAttribute("route-href");
    await wait(0);
    expect(keys()).toEqual(["/a"]);

    link.setAttribute("route-href", "/other");
    await wait(0);
    expect(keys()).toEqual(["/other"]);
  });

  it("registers nothing while detached", async () => {
    const [link] = mount(
      `<spa-a route-href="/other"><a href="/a">A</a></spa-a>`
    );
    await wait(0);
    link.remove();
    await wait(0);
    link.removeAttribute("route-href");
    await wait(0);
    expect(router.routes).toHaveLength(0);
    expect(link.routeInstance).toBeNull();
  });

  it("keeps an author's aria-current and clears page from a replaced anchor", async () => {
    const [step, link] = mount(`
      <spa-a><a href="/" aria-current="step">Step</a></spa-a>
      <spa-a><a href="/">Home</a></spa-a>
    `);
    await wait(0);
    expect(step.isActive).toBe(true);
    expect(anchorOf(step).getAttribute("aria-current")).toBe("step");
    kitRouter.pushState({ url: "/x" });
    await wait(0);
    expect(anchorOf(step).getAttribute("aria-current")).toBe("step");

    kitRouter.pushState({ url: "/" });
    await wait(0);
    const old = anchorOf(link);
    expect(old.getAttribute("aria-current")).toBe("page");
    // a new anchor in front, the old one still in the DOM
    link.prepend(Object.assign(document.createElement("a"), { href: "/b" }));
    await wait(0);
    expect(old.hasAttribute("aria-current")).toBe(false);
  });
});

describe("spa-a redirect (no anchor)", () => {
  beforeEach(() => resetRouter());
  afterEach(() => {
    document.body.innerHTML = "";
    router.routes = [];
    vi.restoreAllMocks();
    resetRouter();
  });

  it("pushes route-href on its listen-for event, never on a click", () => {
    const [redirect] = mount(`
      <spa-a route-href="/done" listen-for="super-form-success">
        <form><button>Save</button></form>
      </spa-a>
    `);
    const push = vi.spyOn(kitRouter, "pushState");

    click(redirect.querySelector("button")!);
    click(redirect);
    expect(push).not.toHaveBeenCalled();

    redirect
      .querySelector("form")!
      .dispatchEvent(new CustomEvent("super-form-success", { bubbles: true }));
    expect(push).toHaveBeenCalledWith(
      expect.objectContaining({ url: "/done" })
    );
  });

  it("never navigates on a click without listen-for", async () => {
    const [old, dropped] = mount(`
      <spa-a route-href="/x">Old shape</spa-a>
      <spa-a route-href="/x" listen-for="go-now">Was a redirect</spa-a>
    `);
    // without `listen-for` the listenable base falls back to `click`
    dropped.removeAttribute("listen-for");
    await wait(0);
    const push = vi.spyOn(kitRouter, "pushState");
    click(old);
    click(dropped);
    expect(push).not.toHaveBeenCalled();
  });

  it("navigates on a click elsewhere with listen-for=click host-ref", () => {
    mount(`
      <button id="go">Go</button>
      <spa-a route-href="/x" listen-for="click" host-ref="#go"></spa-a>
    `);
    const push = vi.spyOn(kitRouter, "pushState");
    click(document.querySelector("#go")!);
    expect(push).toHaveBeenCalledWith(expect.objectContaining({ url: "/x" }));
  });

  it("waits delay-ms before navigating", () => {
    vi.useFakeTimers();
    try {
      const [redirect] = mount(
        `<spa-a route-href="/x" listen-for="go-now" delay-ms="50"></spa-a>`
      );
      const push = vi.spyOn(kitRouter, "pushState");
      redirect.dispatchEvent(new Event("go-now"));
      vi.advanceTimersByTime(49);
      expect(push).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      expect(push).toHaveBeenCalledWith(
        expect.objectContaining({ url: "/x" })
      );
    } finally {
      vi.useRealTimers();
    }
  });
});
