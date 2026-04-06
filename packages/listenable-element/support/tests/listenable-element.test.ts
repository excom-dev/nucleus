import { ListenableElement } from "../../index";
import {
  afterEach,
  describe,
  wait,
  expect,
  fixture,
  it,
  vi,
} from "@excom-dev/heft-rig/profiles/default/config/test-utils";

const TAG = "listenable-element-test";
if (!customElements.get(TAG)) {
  ListenableElement.define(TAG);
}

describe("ListenableElement", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("invokes actionHandler via handleEvent", () => {
    const el = fixture<any>(`<${TAG}></${TAG}>`);
    const handler = vi.fn();
    el.actionHandler = handler;
    el.handleEvent(new Event("click"));
    expect(handler).toHaveBeenCalled();
  });

  it("calls preventDefault when configured", () => {
    const el = fixture<any>(`<${TAG} prevent-default></${TAG}>`);
    el.actionHandler = vi.fn();
    const event = new Event("click", { cancelable: true });
    vi.spyOn(event, "preventDefault");
    el.handleEvent(event);
    expect(event.preventDefault).toHaveBeenCalled();
  });

  it("calls stopPropagation when configured", () => {
    const el = fixture<any>(`<${TAG} stop-propagation></${TAG}>`);
    el.actionHandler = vi.fn();
    const event = new Event("click");
    vi.spyOn(event, "stopPropagation");
    el.handleEvent(event);
    expect(event.stopPropagation).toHaveBeenCalled();
  });

  it("filters by keycode", () => {
    const el = fixture<any>(`<${TAG} keycode-filter="enter"></${TAG}>`);
    const handler = vi.fn();
    el.actionHandler = handler;

    el.handleEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    expect(handler).toHaveBeenCalledTimes(1);

    el.handleEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("filters by selector", () => {
    const el = fixture<any>(
      `<${TAG} selector-filter="button"><button></button><div></div></${TAG}>`,
    );
    const handler = vi.fn();
    el.actionHandler = handler;

    const button = el.querySelector("button")!;
    const buttonEvent = new Event("click", { bubbles: true });
    Object.defineProperty(buttonEvent, "target", { value: button });
    el.handleEvent(buttonEvent);
    expect(handler).toHaveBeenCalledTimes(1);

    const div = el.querySelector("div")!;
    const divEvent = new Event("click", { bubbles: true });
    Object.defineProperty(divEvent, "target", { value: div });
    el.handleEvent(divEvent);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("filters by pathname", () => {
    const el = fixture<any>(`<${TAG} pathname-filter="/allowed"></${TAG}>`);
    const handler = vi.fn();
    el.actionHandler = handler;
    el.handleEvent(new Event("click"));
    expect(handler).not.toHaveBeenCalled();
  });

  it("handles lifecycle string events", () => {
    const el = fixture<any>(`<${TAG}></${TAG}>`);
    const handler = vi.fn();
    el.actionHandler = handler;
    el.handleEvent("connected");
    expect(handler).toHaveBeenCalledWith("connected");
  });

  it("does not preventDefault or stopPropagation on lifecycle events", () => {
    const el = fixture<any>(
      `<${TAG} prevent-default stop-propagation></${TAG}>`,
    );
    el.actionHandler = vi.fn();
    el.handleEvent("connected");
    expect(el.actionHandler).toHaveBeenCalledWith("connected");
  });

  it("calls vibrate when vibrateMs is set", () => {
    const el = fixture<any>(`<${TAG} vibrate-ms="50"></${TAG}>`);
    el.actionHandler = vi.fn();
    const vibrateSpy = vi.fn();
    Object.defineProperty(navigator, "vibrate", {
      value: vibrateSpy,
      writable: true,
      configurable: true,
    });
    el.handleEvent(new Event("click"));
    expect(vibrateSpy).toHaveBeenCalledWith(50);
  });

  it("uses default 20ms vibration when vibrateMs is 0", () => {
    const el = fixture<any>(`<${TAG} vibrate-ms="0"></${TAG}>`);
    el.actionHandler = vi.fn();
    const vibrateSpy = vi.fn();
    Object.defineProperty(navigator, "vibrate", {
      value: vibrateSpy,
      writable: true,
      configurable: true,
    });
    el.handleEvent(new Event("click"));
    expect(vibrateSpy).toHaveBeenCalledWith(20);
  });

  it("delays action when delayMs is set", () => {
    vi.useFakeTimers();
    const el = fixture<any>(`<${TAG} delay-ms="100"></${TAG}>`);
    const handler = vi.fn();
    el.actionHandler = handler;
    el.handleEvent(new Event("click"));
    expect(handler).not.toHaveBeenCalled();
    vi.advanceTimersByTime(100);
    expect(handler).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it("uses debounced handler when debouncedActionHandler and delayMs are set", () => {
    const el = fixture<any>(`<${TAG} delay-ms="100"></${TAG}>`);
    const handler = vi.fn();
    el.actionHandler = handler;
    const debouncedHandler = vi.fn();
    el.debouncedActionHandler = debouncedHandler;
    el.handleEvent(new Event("click"));
    expect(debouncedHandler).toHaveBeenCalledTimes(1);
    expect(handler).not.toHaveBeenCalled();
  });

  it("listens to events once", async () => {
    const el = fixture<typeof ListenableElement.CustomElement>(
      `<${TAG} listen-for="input-event" listen-once></${TAG}>`,
    );
    el.actionHandler = vi.fn();
    el.dispatchEvent(new CustomEvent("input-event"));
    el.dispatchEvent(new CustomEvent("input-event"));
    expect(el.actionHandler).toHaveBeenCalledTimes(1);
  });

  it("listens to lifecycles once", async () => {
    const el = fixture<typeof ListenableElement.CustomElement>(
      `<${TAG} listen-for-lifecycle="disconnected" listen-once></${TAG}>`,
    );
    el.actionHandler = vi.fn();
    el.remove();
    await wait(0);
    expect(el.actionHandler).toHaveBeenCalledTimes(1);
    expect(el.actionHandler).toHaveBeenCalledWith("disconnected");
    expect(el._lifecycleTracker).toEqual(["disconnected"]);
    document.body.appendChild(el);
    el.remove();
    await wait(0);
    expect(el.actionHandler).toHaveBeenCalledTimes(1);
  });
});
