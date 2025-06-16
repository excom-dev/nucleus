// @vitest-environment happy-dom
import { describe, it, expect, vi, afterEach } from "vitest";
import { urlMatchesHref } from "./utils";
import { waitForEvent } from "../../common/test-utils";
import "./define";
import { wait } from "../../common/utils";

if (!document.startViewTransition) {
  // @ts-ignore
  document.startViewTransition = (callback: () => void) => {
    callback();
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
          url: "/b/123",
          text: () => Promise.resolve("<span></span>"),
          blob: () => Promise.resolve(new Blob()),
          formData: () => Promise.resolve(new FormData()),
          arrayBuffer: () => Promise.resolve(new ArrayBuffer(13)),
          json: () => ({}),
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
          url: "/b/123",
          text: () => Promise.resolve(""),
          blob: () => Promise.resolve(new Blob()),
          formData: () => Promise.resolve(new FormData()),
          arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)),
          json: () => ({}),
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
        <div>
            <spa-route no-transition route-href="/a" template-ref="#rt"></spa-route>
            <spa-route no-transition route-href="/b/:foo"></spa-route>
            <spa-route no-transition route-href="/b" match-nested></spa-route>
        </div>
        <spa-a route-href="/a"></spa-a>
        <spa-a route-href="/b/:foo" param-foo="123"></spa-a>
        <template id="rt"><p></p></template>
        <spa-a go-back></spa-a>
    `;
    const spaRouteA = document.querySelector(
      "spa-route:first-of-type"
    ) as HTMLSpaRouteElement;
    const spaRouteB = document.querySelector(
      "spa-route:nth-of-type(2)"
    ) as HTMLSpaRouteElement;
    const spaRouteB2 = document.querySelector(
      "spa-route:nth-of-type(3)"
    ) as HTMLSpaRouteElement;
    const spaAA = document.querySelector(
      "spa-a:first-of-type"
    ) as HTMLSpaAElement;
    const spaAB = document.querySelector(
      "spa-a:nth-of-type(2)"
    ) as HTMLSpaAElement;
    const spaABack = document.querySelector(
      "spa-a:nth-of-type(3)"
    ) as HTMLSpaAElement;
    const mockListener = vi.fn();
    document.body.addEventListener("element-rendered-children", mockListener);
    const Transition = spaRouteA.transitionManager;
    vi.spyOn(Transition, "queue");
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(fetchStubs.success as any);

    // load route A
    expect(Transition.firstLoad).toBe(true);
    expect(spaRouteA.children.length).toBe(0);
    spaAA.dispatchEvent(new Event("click"));
    await waitForEvent(spaRouteA, "element-rendered-children");
    // wait 10 ms
    expect(mockListener).toHaveBeenCalled();
    expect(Transition.firstLoad).toBe(false);
    expect(spaRouteA.isLoading).toBe(false);
    expect(spaRouteA.isSuccess).toBe(true);
    expect(spaRouteA.isError).toBe(false);
    expect(spaRouteA.activeUrl).toBe("/a");
    expect(spaRouteA.templatePromise).toBeNull();
    expect(spaRouteA.children?.[0]?.nodeName).toBe("P");
    expect(spaRouteB.isSuccess).toBe(false);
    // anchor is-active should be correct
    expect(spaAA.isActive).toBe(true);
    expect(spaAB.isActive).toBe(false);
    expect(spaABack.isActive).toBe(false);

    // switch to route B / B2
    spaAB.dispatchEvent(new Event("click"));
    await waitForEvent(spaRouteB, "spa-route-forward");
    // await waitForEvent(spaRouteB2, "spa-route-forward");
    console.log(document.body.innerHTML);
    expect(spaRouteB.isLoading).toBe(true);
    expect(spaRouteB.isSuccess).toBe(false);
    expect(spaRouteB.isError).toBe(false);
    // expect(spaRouteB2.isLoading).toBe(true);
    // expect(spaRouteB2.isSuccess).toBe(false);
    // expect(spaRouteB2.isError).toBe(false);
    expect(fetchSpy).toHaveBeenCalledWith("/b/123", expect.any(Object));
    // check that transition manager was called with "render"
    await waitForEvent(spaRouteB, "element-rendered-children");
    // await waitForEvent(spaRouteB2, "element-rendered-children");
    expect(Transition.queue?.mock?.calls?.[0]?.[0]).toBe("unrender");
    expect(Transition.queue?.mock?.calls?.[1]?.[0]).toBe("render");
    expect(spaRouteB.isLoading).toBe(false);
    expect(spaRouteB.isSuccess).toBe(true);
    expect(spaRouteB.isError).toBe(false);
    expect(spaRouteB.activeUrl).toBe("/b/123");
    expect(spaRouteA.isSuccess).toBe(false);
    // anchor is-active should be correct
    expect(spaAA.isActive).toBe(false);
    expect(spaAB.isActive).toBe(true);
    expect(spaABack.isActive).toBe(false);

    // go back
    spaABack.dispatchEvent(new Event("click"));
    // this line needed to properly simulate back navigation within router
    window.dispatchEvent(new Event("popstate"));
    await waitForEvent(spaRouteA, "element-rendered-children");
    
    expect(Transition.queue?.mock?.calls?.[2]?.[0]).toBe("unrender");
    expect(Transition.queue?.mock?.calls?.[3]?.[0]).toBe("render");
    expect(spaRouteA.isSuccess).toBe(true);
    expect(spaRouteA.wentBack).toBe(true);
    expect(spaRouteA.isLoading).toBe(false);
    expect(spaRouteA.isError).toBe(false);
    expect(spaRouteA.activeUrl).toBe("/a");
    expect(spaRouteB.isSuccess).toBe(false);
    // anchor is-active should be correct
    expect(spaAA.isActive).toBe(true);
    expect(spaAB.isActive).toBe(false);
    expect(spaABack.isActive).toBe(false);

    // disable route B
    spaRouteB.isDisabled = true;
    spaAB.dispatchEvent(new Event("click"));
    await wait(10)
    expect(Transition.queue?.mock?.calls?.[4]?.[0]).toBe("unrender");
    expect(Transition.queue?.mock?.calls?.[5]?.[0]).toBe(undefined);
    expect(spaRouteA.isSuccess).toBe(false);
    expect(spaRouteB.isLoading).toBe(false);
    expect(spaRouteB.isSuccess).toBe(false);
    expect(spaRouteB.isError).toBe(false);
    // anchor is-active should be correct
    expect(spaAA.isActive).toBe(false);
    expect(spaAB.isActive).toBe(true);
    expect(spaABack.isActive).toBe(false);

    // enable route B
    spaRouteB.isDisabled = false;
    await waitForEvent(spaRouteB, "element-rendered-children");
    expect(Transition.queue?.mock?.calls?.[5]?.[0]).toBe("render");
    expect(Transition.queue?.mock?.calls?.[6]?.[0]).toBe(undefined);
    expect(spaRouteB.isLoading).toBe(false);
    expect(spaRouteB.isSuccess).toBe(true);
    expect(spaRouteB.isError).toBe(false);
    // anchor is-active should be correct
    expect(spaAA.isActive).toBe(false);
    expect(spaAB.isActive).toBe(true);
    expect(spaABack.isActive).toBe(false);

    // test aborting
    // vi.spyOn(spaRouteB, "abortRequest");
    // spaAA.dispatchEvent(new Event("click"));
    // spaAB.dispatchEvent(new Event("click"));
    // spaAA.dispatchEvent(new Event("click"));
    // expect(spaRouteB.abortRequest).toHaveBeenCalled();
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
