import {
  afterEach,
  describe,
  expect,
  fixture,
  it,
  vi,
  wait,
} from "@excom/nucleus-test";
import "../../index";
import {
  fakes,
  lastFake,
  resetFakes,
  stubIntersectionObserver,
} from "./fake-intersection-observer";

const mount = (attrs = "", inner = `<section>Seen</section>`) =>
  fixture<HTMLDetectVisibilityElement>(
    `<detect-visibility ${attrs}>${inner}</detect-visibility>`
  );

describe("detect-visibility", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
    resetFakes();
  });

  it("observes its first element child by default, once, with the viewport as root", () => {
    stubIntersectionObserver();
    const el = mount();

    expect(fakes).toHaveLength(1);
    expect(lastFake().targets).toEqual([el.firstElementChild]);
    expect(lastFake().options.root).toBe(null);
    expect(lastFake().options.threshold).toEqual([0]);
    expect(el.provision).toBe(null);
    // nothing private shows before the first report
    expect(el.getAttributeNames()).toEqual([]);
  });

  it("observes itself when it has no element child", () => {
    stubIntersectionObserver();
    const el = mount("", "text only");
    expect(lastFake().targets).toEqual([el]);
  });

  it("follows target-ref, root-ref, root-margin and observe-threshold", () => {
    stubIntersectionObserver();
    document.body.innerHTML = `<div id="scroller"></div><p id="other"></p>`;
    mount(
      `target-ref="#other" root-ref="#scroller" root-margin="200px" observe-threshold="0 0.5 nope 2 1"`
    );

    const { options, targets } = lastFake();
    expect(targets).toEqual([document.getElementById("other")]);
    expect(options.root).toBe(document.getElementById("scroller"));
    expect(options.rootMargin).toBe("200px");
    // invalid tokens dropped
    expect(options.threshold).toEqual([0, 0.5, 1]);
  });

  it("reflects visibility, publishes provision and fires change on each flip", () => {
    stubIntersectionObserver();
    const el = mount();
    const change = vi.fn();
    el.parentElement!.addEventListener("detect-visibility-changed", change);

    lastFake().report(false);
    // first report, still hidden: provision only
    expect(el.provision).toEqual({
      isIntersecting: false,
      intersectionRatio: 0,
      time: 42,
    });
    expect(change).not.toHaveBeenCalled();

    lastFake().report(true, 0.6);
    expect(el.hasAttribute("is-visible")).toBe(true);
    expect(el.hasAttribute("was-visible")).toBe(true);
    expect(el.provision).toEqual({
      isIntersecting: true,
      intersectionRatio: 0.6,
      time: 42,
    });
    expect(change).toHaveBeenCalledTimes(1);
    expect(change.mock.calls[0][0].detail).toBe(el.provision);

    // same visibility, new ratio: provision moves, no event
    lastFake().report(true, 0.9);
    expect(el.provision!.intersectionRatio).toBe(0.9);
    expect(change).toHaveBeenCalledTimes(1);

    lastFake().report(false);
    expect(el.hasAttribute("is-visible")).toBe(false);
    expect(el.hasAttribute("was-visible")).toBe(true);
    expect(change).toHaveBeenCalledTimes(2);
    expect(change.mock.calls[1][0].detail.isIntersecting).toBe(false);
  });

  it("fires change on a first report that is already visible", () => {
    stubIntersectionObserver();
    const el = mount();
    const change = vi.fn();
    el.parentElement!.addEventListener("detect-visibility-changed", change);

    lastFake().report(true);

    expect(change).toHaveBeenCalledTimes(1);
  });

  it("stops observing after the first visible with observe-once", () => {
    stubIntersectionObserver();
    const el = mount("observe-once");
    const fake = lastFake();

    fake.report(false);
    expect(fake.disconnect).not.toHaveBeenCalled();

    fake.report(true);
    expect(fake.disconnect).toHaveBeenCalledTimes(1);
    expect(el._observer).toBe(null);
    expect(el.hasAttribute("is-visible")).toBe(true);
    expect(el.hasAttribute("was-visible")).toBe(true);

    // an option change does not resume observing
    el.setAttribute("root-margin", "10px");
    expect(fakes).toHaveLength(1);
  });

  it("re-observes on any option change and disconnects the old observer", () => {
    stubIntersectionObserver();
    const el = mount();
    const first = lastFake();

    el.setAttribute("root-margin", "50px");

    expect(first.disconnect).toHaveBeenCalledTimes(1);
    expect(fakes).toHaveLength(2);
    expect(lastFake().options.rootMargin).toBe("50px");

    el.setAttribute("observe-threshold", "0.25");
    expect(fakes).toHaveLength(3);
    expect(lastFake().options.threshold).toEqual([0.25]);
  });

  it("disconnects on a real removal", async () => {
    stubIntersectionObserver();
    const el = mount();
    const fake = lastFake();

    el.remove();
    await wait(0);

    expect(fake.disconnect).toHaveBeenCalledTimes(1);
    expect(el._observer).toBe(null);
  });

  it("keeps the observer across a synchronous move", async () => {
    stubIntersectionObserver();
    const el = mount();
    const parent = el.parentElement!;
    const fake = lastFake();

    el.remove();
    parent.append(el);
    await wait(0);

    expect(fake.disconnect).not.toHaveBeenCalled();
    expect(fakes).toHaveLength(1);
  });

  it("rebuilds the observer on a genuine reconnect", async () => {
    stubIntersectionObserver();
    const el = mount();
    const first = lastFake();

    el.remove();
    await wait(0);
    document.body.append(el);
    await wait(0);

    expect(first.disconnect).toHaveBeenCalled();
    expect(fakes).toHaveLength(2);
    expect(lastFake().targets).toEqual([el.firstElementChild]);
  });

  it("logs once and does nothing without IntersectionObserver", () => {
    vi.stubGlobal("IntersectionObserver", undefined);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const el = mount();
    expect(el.provision).toBe(null);
    expect(el._observer).toBe(null);
    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0].join(" ")).toContain("detect-visibility");
  });

  it("stops observing when observe-once is set after the target was seen", () => {
    stubIntersectionObserver();
    const el = mount();
    lastFake().report(true);
    expect(el.hasAttribute("is-visible")).toBe(true);
    expect(el._observer).not.toBe(null);
    el.setAttribute("observe-once", "");
    expect(el._observer).toBe(null);
  });
});
