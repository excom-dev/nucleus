import "../../index";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  fixture,
  it,
  vi,
  wait,
} from "@excom-dev/heft-rig/profiles/default/config/test-utils";

function createSwMock() {
  const listeners: Record<string, Function> = {};
  return {
    addEventListener: vi.fn((type: string, cb: Function) => {
      listeners[type] = cb;
    }),
    removeEventListener: vi.fn((type: string) => {
      delete listeners[type];
    }),
    dispatchEvent: (event: Event) => {
      listeners[event.type]?.(event);
    },
    ready: Promise.resolve(),
    _listeners: listeners,
  };
}

describe("service-worker", () => {
  let swMock: ReturnType<typeof createSwMock>;
  const actualSW = navigator.serviceWorker;

  beforeEach(() => {
    swMock = createSwMock();
    Object.defineProperty(navigator, "serviceWorker", {
      value: swMock,
      configurable: true,
    });
  });

  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
    Object.defineProperty(navigator, "serviceWorker", {
      value: actualSW,
      configurable: true,
    });
  });

  it("defines the service-worker custom element", () => {
    expect(customElements.get("service-worker")).toBeTruthy();
  });

  it("sets isSupported and isReady on connect", async () => {
    const el = fixture<HTMLServiceWorkerElement>(
      `<service-worker></service-worker>`,
    );

    expect(el.isSupported).toBe(true);

    await wait(0);

    expect(el).dom.to.equalTag(
      `<service-worker is-mounted is-ready is-supported></service-worker>`,
    );
  });

  it("reflects isMounted by default", () => {
    const el = fixture<HTMLServiceWorkerElement>(
      `<service-worker></service-worker>`,
    );

    expect(el).dom.to.equalTag(
      `<service-worker is-mounted is-supported></service-worker>`,
    );
  });

  it("relays all default SW events when relay-events is bare", () => {
    const el = fixture<HTMLServiceWorkerElement>(
      `<service-worker relay-events></service-worker>`,
    );

    let received = "";
    el.addEventListener("message", (e) => {
      received = (e as CustomEvent).detail;
    });

    swMock.dispatchEvent(new MessageEvent("message", { data: "hello" }));

    expect(received).toBe("hello");
  });

  it("only relays specified events when relay-events has a value", () => {
    const el = fixture<HTMLServiceWorkerElement>(
      `<service-worker relay-events="controllerchange"></service-worker>`,
    );

    const messageSpy = vi.fn();
    el.addEventListener("message", messageSpy);

    swMock.dispatchEvent(new MessageEvent("message", { data: "hello" }));
    expect(messageSpy).not.toHaveBeenCalled();

    expect(swMock._listeners["controllerchange"]).toBeDefined();
  });

  it("removes all SW event listeners when relay-events is removed", () => {
    const el = fixture<HTMLServiceWorkerElement>(
      `<service-worker relay-events></service-worker>`,
    );

    const messageSpy = vi.fn();
    el.addEventListener("message", messageSpy);

    el.removeAttribute("relay-events");

    swMock.dispatchEvent(new MessageEvent("message", { data: "hello" }));

    expect(messageSpy).not.toHaveBeenCalled();
    expect(swMock.removeEventListener).toHaveBeenCalledWith(
      "message",
      expect.any(Function),
    );
  });

  it("removes previous relay listeners when relay-events value changes", () => {
    const el = fixture<HTMLServiceWorkerElement>(
      `<service-worker relay-events="message"></service-worker>`,
    );

    expect(swMock._listeners["message"]).toBeDefined();

    el.setAttribute("relay-events", "controllerchange");

    expect(swMock.removeEventListener).toHaveBeenCalledWith(
      "message",
      expect.any(Function),
    );
    expect(swMock._listeners["controllerchange"]).toBeDefined();
  });

  it("cleans up event listeners on disconnect", async () => {
    const el = fixture<HTMLServiceWorkerElement>(
      `<service-worker relay-events></service-worker>`,
    );

    el.remove();
    await wait(0);

    expect(swMock.removeEventListener).toHaveBeenCalledWith(
      "message",
      expect.any(Function),
    );
    expect(swMock.removeEventListener).toHaveBeenCalledWith(
      "messageerror",
      expect.any(Function),
    );
    expect(swMock.removeEventListener).toHaveBeenCalledWith(
      "controllerchange",
      expect.any(Function),
    );
  });

  it("relays messageerror events", () => {
    const el = fixture<HTMLServiceWorkerElement>(
      `<service-worker relay-events></service-worker>`,
    );

    const spy = vi.fn();
    el.addEventListener("messageerror", spy);

    swMock.dispatchEvent(
      new MessageEvent("messageerror", { data: "error data" }),
    );

    expect(spy).toHaveBeenCalled();
  });

  it("emits event with correct detail from SW message data", () => {
    const el = fixture<HTMLServiceWorkerElement>(
      `<service-worker relay-events></service-worker>`,
    );

    let detail: any;
    el.addEventListener("message", (e) => {
      detail = (e as CustomEvent).detail;
    });

    swMock.dispatchEvent(
      new MessageEvent("message", { data: { type: "CACHE_UPDATED", url: "/api" } }),
    );

    expect(detail).toEqual({ type: "CACHE_UPDATED", url: "/api" });
  });
});

describe("service-worker (unsupported)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("does not set isSupported when serviceWorker is unavailable", () => {
    const desc = Object.getOwnPropertyDescriptor(navigator, "serviceWorker");
    // @ts-expect-error
    delete navigator.serviceWorker;

    const el = fixture<HTMLServiceWorkerElement>(
      `<service-worker></service-worker>`,
    );

    expect(el).dom.to.equalTag(`<service-worker is-mounted></service-worker>`);

    if (desc) {
      Object.defineProperty(navigator, "serviceWorker", desc);
    }
  });
});
