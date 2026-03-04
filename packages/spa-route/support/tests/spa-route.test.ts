import "../../index";
import { urlMatchesHref } from "../../src/utils";
import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from "@excom-dev/heft-rig/node_modules/vitest";
import { waitForEvent } from "@excom-dev/heft-rig/profiles/default/config/test-utils";

const happyDomScopeHack = (element: Element | Document) => {
  const _oldQS = element.querySelector;
  vi.spyOn(element, "querySelector").mockImplementation((str, ...args) => {
    return _oldQS.call(
      element,
      str.trim().startsWith(":scope") ? str.replace(":scope", "") : str,
      ...args,
    );
  });
};

if (!document.startViewTransition) {
  // @ts-ignore shim
  document.startViewTransition = ({ update }) => {
    update();
    return {
      ready: Promise.resolve(),
      finished: Promise.resolve(),
      cancel: () => {},
    };
  };
}

const fetchStubs = {
  success: () => {
    // resolve after 2ms
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          ok: true,
          status: 200,
          statusText: "OK",
          headers: new Headers({
            "content-type": "application/json",
          }),
          bodyUsed: false,
          redirected: false,
          type: "basic",
          url: "/b/123.html",
          text: () => Promise.resolve("<span></span>"),
          blob: () => Promise.resolve(new Blob()),
          formData: () => Promise.resolve(new FormData()),
          arrayBuffer: () => Promise.resolve(new ArrayBuffer(13)),
          json: () => Promise.resolve({}),
        });
      }, 5);
    });
  },
  error: () => {
    // resolve after 2ms
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          ok: false,
          status: 500,
          statusText: "Internal Server Error",
          headers: new Headers({
            "content-type": "application/json",
          }),
          bodyUsed: false,
          redirected: false,
          type: "basic",
          url: "/b/123.html",
          text: () => Promise.resolve(""),
          blob: () => Promise.resolve(new Blob()),
          formData: () => Promise.resolve(new FormData()),
          arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)),
          json: () => Promise.resolve({}),
        });
      }, 5);
    });
  },
};

describe("spa-route / spa-a", () => {
  afterEach(() => {
    window.location.href = "/";
    document.body.innerHTML = "";
  });
  it("changes routes", async () => {
    document.body.innerHTML = `
      <spa-manager>
          <spa-route route-href="/a" template-ref="#rt"></spa-route>
          <spa-route route-href="/b/:foo" template-ref="/b/:foo.html"></spa-route>
          <spa-route route-href="/b" match-nested>
            <template>Test 2</template>
          </spa-route>
      </spa-manager>
      <spa-a route-href="/a"></spa-a>
      <spa-a route-href="/b/:foo" param-foo="123"></spa-a>
      <template id="rt"><p></p></template>
    `;
    const spaManager = document.querySelector(
      "spa-manager",
    ) as HTMLSpaManagerElement;
    const spaRouteA = document.querySelector(
      "spa-route:first-of-type",
    ) as HTMLSpaRouteElement;
    const spaRouteB = document.querySelector(
      "spa-route:nth-of-type(2)",
    ) as HTMLSpaRouteElement;
    const spaRouteB2 = document.querySelector(
      "spa-route:nth-of-type(3)",
    ) as HTMLSpaRouteElement;
    const spaAA = document.querySelector(
      "spa-a:first-of-type",
    ) as HTMLSpaAElement;
    const spaAB = document.querySelector(
      "spa-a:nth-of-type(2)",
    ) as HTMLSpaAElement;
    happyDomScopeHack(document);
    happyDomScopeHack(spaRouteB2);
    const mockListener = vi.fn();
    document.body.addEventListener("element-rendered-children", mockListener);
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(fetchStubs.success as any);
    const runCallbacksSpy = vi.spyOn(spaManager, "updateRoutes");
    const transitionSpy = vi.spyOn(document, "startViewTransition");

    // load route A
    expect(runCallbacksSpy).toHaveBeenCalledTimes(0);
    expect(transitionSpy).toHaveBeenCalledTimes(0);
    expect(spaManager.hasRendered).toBe(false);
    expect(spaManager.lastMove).toBe(null);
    expect(spaManager.activeUrl).toBe("/");
    expect(spaRouteA.children.length).toBe(0);
    spaAA.dispatchEvent(new Event("click"));
    await waitForEvent(spaRouteA, "element-rendered-children");
    expect(mockListener).toHaveBeenCalled();
    expect(spaManager.hasRendered).toBe(true);
    expect(spaRouteA.isLoading).toBe(false);
    expect(spaRouteA.isActive).toBe(true);
    expect(spaRouteA.isError).toBe(false);
    expect(spaRouteA.templatePromise).toBeNull();
    expect(spaRouteA.children?.[0]?.nodeName).toBe("P");
    expect(spaRouteB.isActive).toBe(false);
    // should be zero since first load
    expect(runCallbacksSpy).toHaveBeenCalledTimes(0);
    expect(transitionSpy).toHaveBeenCalledTimes(0);
    // anchor is-active should be correct
    expect(spaAA.isActive).toBe(true);
    expect(spaAB.isActive).toBe(false);

    // switch to route B / B2
    await waitForEvent(spaManager, "spa-manager-push", () => {
      spaAB.dispatchEvent(new Event("click"));
    });
    await new Promise((resolve) => setTimeout(resolve, 2));
    expect(fetchSpy).toHaveBeenCalledWith("/b/123.html", expect.any(Object));
    // check that transition manager was called with "render"
    await waitForEvent(spaRouteB, "element-rendered-children");
    expect(runCallbacksSpy).toHaveBeenCalledTimes(1);
    expect(transitionSpy).toHaveBeenCalledTimes(1);
    expect(spaManager.lastMove).toBe("push");
    expect(spaManager.activeUrl).toBe("/b/123");
    expect(spaRouteB.isLoading).toBe(false);
    expect(spaRouteB.isActive).toBe(true);
    expect(spaRouteB.isError).toBe(false);
    expect(spaRouteB2.isLoading).toBe(false);
    expect(spaRouteB2.isActive).toBe(true);
    expect(spaRouteB2.isError).toBe(false);
    expect(spaRouteA.isActive).toBe(false);
    // anchor is-active should be correct
    expect(spaAA.isActive).toBe(false);
    expect(spaAB.isActive).toBe(true);

    // Simulate user back
    history.back();
    // this two lines needed to properly simulate back navigation within router due to lack of support in happy-dom
    // @ts-expect-error
    history.state.id = spaManager.router?.states.slice(-2)[0].id;
    window.dispatchEvent(new Event("popstate"));

    await waitForEvent(spaRouteA, "element-rendered-children");

    expect(runCallbacksSpy).toHaveBeenCalledTimes(2);
    expect(transitionSpy).toHaveBeenCalledTimes(2);
    expect(spaManager.lastMove).toBe("back");
    expect(spaManager.activeUrl).toBe("/a");
    expect(spaRouteA.isActive).toBe(true);
    expect(spaRouteA.isLoading).toBe(false);
    expect(spaRouteA.isError).toBe(false);
    expect(spaRouteB.isActive).toBe(false);
    // anchor is-active should be correct
    expect(spaAA.isActive).toBe(true);
    expect(spaAB.isActive).toBe(false);

    // Simulate user forward
    history.forward();
    // this two lines needed to properly simulate forward navigation within router due to lack of support in happy-dom
    // @ts-expect-error
    history.state.id = spaManager.router?.states.slice(-1)[0].id;
    window.dispatchEvent(new Event("popstate"));

    await waitForEvent(spaRouteB, "element-rendered-children");

    expect(runCallbacksSpy).toHaveBeenCalledTimes(3);
    expect(transitionSpy).toHaveBeenCalledTimes(3);
    expect(spaManager.lastMove).toBe("forward");
    expect(spaManager.activeUrl).toBe("/b/123");
    expect(spaRouteA.isActive).toBe(false);
    expect(spaRouteB.isActive).toBe(true);
    expect(spaRouteB2.isActive).toBe(true);
    // anchor is-active should be correct
    expect(spaAA.isActive).toBe(false);
    expect(spaAB.isActive).toBe(true);

    vi.restoreAllMocks();
  });

  it("does not activate fallback is previous route is active", async () => {
    document.body.innerHTML = `
      <spa-manager>
        <spa-route route-href="/"><template>A</template></spa-route>
        <spa-route route-href="/b"><template>B</template></spa-route>
        <spa-route route-regex=".*" is-fallback><template>Fallback</template></spa-route>
        <spa-route route-href="/"><template>C</template></spa-route>
      </spa-manager>
      <spa-a route-href="/b"></spa-a>
      <spa-a route-href="/nothing"></spa-a>
    `;
    const spaRouteA = document.querySelector(
      "spa-route:first-of-type",
    ) as HTMLSpaRouteElement;
    const spaRouteB = document.querySelector(
      "spa-route:nth-of-type(2)",
    ) as HTMLSpaRouteElement;
    const spaRouteFallback = document.querySelector(
      "spa-route:nth-of-type(3)",
    ) as HTMLSpaRouteElement;
    const spaRouteC = document.querySelector(
      "spa-route:nth-of-type(4)",
    ) as HTMLSpaRouteElement;
    expect(spaRouteA.isActive).toBe(true);
    expect(spaRouteB.isActive).toBe(false);
    expect(spaRouteFallback.isActive).toBe(false);
    expect(spaRouteC.isActive).toBe(true);

    const spaAB = document.querySelector(
      "spa-a:first-of-type",
    ) as HTMLSpaAElement;
    const spaANothing = document.querySelector(
      "spa-a:nth-of-type(2)",
    ) as HTMLSpaAElement;
    await waitForEvent(document.body, "spa-manager-rendered", () => {
      spaAB.dispatchEvent(new Event("click"));
    });
    expect(spaRouteA.isActive).toBe(false);
    expect(spaRouteB.isActive).toBe(true);
    expect(spaRouteFallback.isActive).toBe(false);
    expect(spaRouteC.isActive).toBe(false);
    expect(spaAB.isActive).toBe(true);
    expect(spaANothing.isActive).toBe(false);

    await waitForEvent(document.body, "spa-manager-rendered", () => {
      spaANothing.dispatchEvent(new Event("click"));
    });
    expect(spaRouteA.isActive).toBe(false);
    expect(spaRouteB.isActive).toBe(false);
    expect(spaRouteFallback.isActive).toBe(true);
    expect(spaRouteC.isActive).toBe(false);
    expect(spaAB.isActive).toBe(false);
    expect(spaANothing.isActive).toBe(true);
  });
});

describe("utils", () => {
  it("urlMatchesHref", () => {
    expect(urlMatchesHref("/a", "/a")).toBe(true);
    expect(urlMatchesHref("/a", "/b")).toBe(false);
    expect(urlMatchesHref("/a", "/a/")).toBe(false);
    expect(urlMatchesHref("/a/", "/a")).toBe(false);
    expect(urlMatchesHref("/a", "/a/b")).toBe(false);
    expect(urlMatchesHref("/a/b", "/a")).toBe(false);
    expect(urlMatchesHref("/a/b", "/a/b")).toBe(true);
    // search
    expect(urlMatchesHref("/a?foo=1", "/a?foo=1")).toBe(true);
    expect(urlMatchesHref("/a?foo=1", "/a/?foo=2")).toBe(false);
    expect(urlMatchesHref("/a?foo=1", "/a/?foo=1&bar=2")).toBe(false);
    expect(urlMatchesHref("/a?foo=1&bar=2", "/a?bar=2&foo=1")).toBe(true);
    // hash
    expect(urlMatchesHref("/a#foo", "/a#foo")).toBe(true);
    expect(urlMatchesHref("/a#foo", "/a/#bar")).toBe(false);
    expect(urlMatchesHref("/a#foo", "/a/#foo/bar")).toBe(false);
    expect(urlMatchesHref("/a#foo/bar", "/a/#foo")).toBe(false);
  });
});
