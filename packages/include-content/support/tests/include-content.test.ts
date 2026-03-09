import "../../index";
import {
  afterEach,
  describe,
  expect,
  fixture,
  it,
  vi,
  wait,
  waitForEvent,
} from "@excom-dev/heft-rig/profiles/default/config/test-utils";

describe("include-content", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("renders inline template when activated", async () => {
    const el = fixture<HTMLIncludeContentElement>(
      `<include-content><template><p>hello</p></template></include-content>`,
    );

    expect(el.isActive).toBeFalsy();

    await waitForEvent(el, "include-content-did-render", () => {
      el.isActive = true;
    });

    expect(el).dom.to.equalTag(
      `<include-content is-active did-load></include-content>`,
    );
    expect(el.querySelector("p")?.textContent).toBe("hello");
  });

  it("unrenders content when deactivated", async () => {
    const el = fixture<HTMLIncludeContentElement>(
      `<include-content><template><p>hello</p></template></include-content>`,
    );

    await waitForEvent(el, "include-content-did-render", () => {
      el.isActive = true;
    });

    expect(el.querySelector("p")).not.toBeNull();

    el.isActive = false;
    await wait(0);

    expect(el).dom.to.equalTag(`<include-content></include-content>`);
    expect(el.querySelector("p")).toBeNull();
  });

  it("activates after idle when idleLoad is set", async () => {
    const el = fixture<HTMLIncludeContentElement>(
      `<include-content idle-load><template><p>idle</p></template></include-content>`,
    );

    expect(el.isActive).toBeFalsy();
    await wait(25);
    expect(el.isActive).toBe(true);
  });

  it("does not activate via idleLoad if already active", () => {
    const el = fixture<HTMLIncludeContentElement>(
      `<include-content is-active idle-load><template><p>idle</p></template></include-content>`,
    );

    expect(el.isActive).toBe(true);
  });

  it("does not activate if idleLoad is removed before idle fires", async () => {
    const el = fixture<HTMLIncludeContentElement>(
      `<include-content idle-load><template><p>idle</p></template></include-content>`,
    );

    el.idleLoad = false;
    await wait(25);
    expect(el.isActive).toBeFalsy();
  });

  it("creates an observer when lazyLoad is set", () => {
    const observeSpy = vi.fn();
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        observe = observeSpy;
        disconnect = vi.fn();
        unobserve = vi.fn();
      },
    );

    const el = fixture<HTMLIncludeContentElement>(
      `<include-content lazy-load><template><p>lazy</p></template></include-content>`,
    );

    expect(el.observer).not.toBeNull();
    expect(observeSpy).toHaveBeenCalledWith(el);
  });

  it("creates an observer when lazyUnload is set", () => {
    const observeSpy = vi.fn();
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        observe = observeSpy;
        disconnect = vi.fn();
        unobserve = vi.fn();
      },
    );

    const el = fixture<HTMLIncludeContentElement>(
      `<include-content lazy-unload><template><p>lazy</p></template></include-content>`,
    );

    expect(el.observer).not.toBeNull();
    expect(observeSpy).toHaveBeenCalledWith(el);
  });

  it("destroys observer when lazyLoad is removed", () => {
    const disconnectSpy = vi.fn();
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        observe = vi.fn();
        disconnect = disconnectSpy;
        unobserve = vi.fn();
      },
    );

    const el = fixture<HTMLIncludeContentElement>(
      `<include-content lazy-load><template><p>lazy</p></template></include-content>`,
    );

    expect(el.observer).not.toBeNull();

    el.lazyLoad = false;

    expect(disconnectSpy).toHaveBeenCalled();
    expect(el.observer).toBeNull();
  });

  it("destroys observer on disconnect", async () => {
    const disconnectSpy = vi.fn();
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        observe = vi.fn();
        disconnect = disconnectSpy;
        unobserve = vi.fn();
      },
    );

    const el = fixture<HTMLIncludeContentElement>(
      `<include-content lazy-load><template><p>lazy</p></template></include-content>`,
    );

    expect(el.observer).not.toBeNull();

    el.remove();
    await wait(0);

    expect(disconnectSpy).toHaveBeenCalled();
    expect(el.observer).toBeNull();
  });

  it("activates via observer when intersecting with lazyLoad", () => {
    let observerCallback: (entries: Partial<IntersectionObserverEntry>[]) => void;
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(cb: any) {
          observerCallback = cb;
        }
        observe = vi.fn();
        disconnect = vi.fn();
        unobserve = vi.fn();
      },
    );

    const el = fixture<HTMLIncludeContentElement>(
      `<include-content lazy-load><template><p>lazy</p></template></include-content>`,
    );

    expect(el.isActive).toBeFalsy();

    observerCallback!([{ isIntersecting: true }]);

    expect(el.isActive).toBe(true);
  });

  it("deactivates via observer when not intersecting with lazyUnload", () => {
    let observerCallback: (entries: Partial<IntersectionObserverEntry>[]) => void;
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(cb: any) {
          observerCallback = cb;
        }
        observe = vi.fn();
        disconnect = vi.fn();
        unobserve = vi.fn();
      },
    );

    const el = fixture<HTMLIncludeContentElement>(
      `<include-content lazy-load lazy-unload><template><p>lazy</p></template></include-content>`,
    );

    observerCallback!([{ isIntersecting: true }]);
    expect(el.isActive).toBe(true);

    observerCallback!([{ isIntersecting: false }]);
    expect(el.isActive).toBe(false);
  });

  it("rebuilds observer on reconnect when lazy options are set", async () => {
    const observeSpy = vi.fn();
    const disconnectSpy = vi.fn();
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        observe = observeSpy;
        disconnect = disconnectSpy;
        unobserve = vi.fn();
      },
    );

    const el = fixture<HTMLIncludeContentElement>(
      `<include-content lazy-load><template><p>lazy</p></template></include-content>`,
    );

    expect(observeSpy).toHaveBeenCalledTimes(1);

    el.remove();
    await wait(0);
    expect(disconnectSpy).toHaveBeenCalled();

    document.body.appendChild(el);
    await wait(0);
    expect(observeSpy).toHaveBeenCalledTimes(2);
  });

  it("destroys observer when activated without lazyUnload", () => {
    const disconnectSpy = vi.fn();
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        observe = vi.fn();
        disconnect = disconnectSpy;
        unobserve = vi.fn();
      },
    );

    const el = fixture<HTMLIncludeContentElement>(
      `<include-content lazy-load><template><p>lazy</p></template></include-content>`,
    );

    expect(el.observer).not.toBeNull();

    el.isActive = true;

    expect(disconnectSpy).toHaveBeenCalled();
    expect(el.observer).toBeNull();
  });

  it("passes observer options from element attributes", () => {
    let receivedOptions: any;
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(_cb: any, opts: any) {
          receivedOptions = opts;
        }
        observe = vi.fn();
        disconnect = vi.fn();
        unobserve = vi.fn();
      },
    );

    fixture<HTMLIncludeContentElement>(
      `<include-content lazy-load observer-root-margin="10px" observer-threshold="0.5" observer-delay="100"></include-content>`,
    );

    expect(receivedOptions.rootMargin).toBe("10px");
    expect(receivedOptions.threshold).toBe(0.5);
    expect(receivedOptions.delay).toBe(100);
  });

  it("uses default observer root margin when not specified", () => {
    let receivedOptions: any;
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(_cb: any, opts: any) {
          receivedOptions = opts;
        }
        observe = vi.fn();
        disconnect = vi.fn();
        unobserve = vi.fn();
      },
    );

    fixture<HTMLIncludeContentElement>(
      `<include-content lazy-load></include-content>`,
    );

    expect(receivedOptions.rootMargin).toBe("-1px -1px -1px -1px");
  });

  it("interpolates params in getRef", () => {
    const el = fixture<HTMLIncludeContentElement>(
      `<include-content template-ref="/content/:id/view" param-id="42"></include-content>`,
    );

    expect(el.getRef()).toBe("/content/42/view");
  });

  it("interpolates multiple params in getRef", () => {
    const el = fixture<HTMLIncludeContentElement>(
      `<include-content template-ref="/users/:userId/posts/:postId" param-user-id="5" param-post-id="10"></include-content>`,
    );

    expect(el.getRef()).toBe("/users/5/posts/10");
  });

  it("returns templateRef as-is when no params match", () => {
    const el = fixture<HTMLIncludeContentElement>(
      `<include-content template-ref="/static/content"></include-content>`,
    );

    expect(el.getRef()).toBe("/static/content");
  });

  it("returns empty string when no templateRef is set", () => {
    const el = fixture<HTMLIncludeContentElement>(
      `<include-content></include-content>`,
    );

    expect(el.getRef()).toBe("");
  });
});
