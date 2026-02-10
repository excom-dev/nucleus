import "../../index";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
} from "@excom-dev/heft-rig/node_modules/vitest";
import { wait } from "@excom-dev/heft-rig/profiles/default/config/test-utils";

function serviceWorkerMock() {
  const listeners = {};
  return {
    addEventListener: (type, cb) => {
      listeners[type] = cb;
    },
    removeEventListener: (type, cb) => {
      delete listeners[type];
    },
    dispatchEvent: (event) => {
      listeners[event.type]?.(event);
    },
    ready: Promise.resolve(),
  };
}

describe("service-worker", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });
  const actualServiceWorker = navigator.serviceWorker;
  beforeAll(() => {
    Object.defineProperty(navigator, "serviceWorker", {
      value: serviceWorkerMock(),
      configurable: true,
    });
  });
  it("instatiates the right booleans when connected", async () => {
    const sw = document.createElement("service-worker");
    expect(sw.isMounted).to.be.false;
    expect(sw.isSupported).to.be.false;
    expect(sw.isReady).to.be.false;
    document.body.appendChild(sw);
    await wait();
    expect(sw.isMounted).to.be.true;
    expect(sw.isSupported).to.be.true;
    expect(sw.isReady).to.be.true;
  });

  it("relays events from service worker", async () => {
    document.body.innerHTML = `<service-worker relay-events></service-worker>`;
    const sw = document.querySelector("service-worker")!;
    let message = "";
    sw.addEventListener("message", (e) => {
      message = (e as CustomEvent).detail;
    });
    const event = new MessageEvent("message", { data: "hello" });
    navigator.serviceWorker.dispatchEvent(event);
    expect(message).to.equal("hello");
  });

  it("relays configured events from service worker", async () => {
    document.body.innerHTML = `<service-worker relay-events="controllerchange"></service-worker>`;
    const sw = document.querySelector("service-worker")!;
    let message = "";
    sw.addEventListener("message", (e) => {
      message = (e as CustomEvent).detail;
    });
    const event = new MessageEvent("testevent", { data: "hello" });
    navigator.serviceWorker.dispatchEvent(event);
    expect(message).to.equal("");
  });

  it("removes relayed events when relay-events is removed", async () => {
    document.body.innerHTML = `<service-worker relay-events></service-worker>`;
    const sw = document.querySelector("service-worker")!;
    let message = "";
    sw.addEventListener("message", (e) => {
      message = (e as CustomEvent).detail;
    });
    sw.removeAttribute("relay-events");
    const event = new MessageEvent("message", { data: "hello" });
    navigator.serviceWorker.dispatchEvent(event);
    expect(message).to.not.equal("hello");
  });

  it("relayed event listeners when element is disconnected", async () => {
    document.body.innerHTML = `<service-worker relay-events></service-worker>`;
    const sw = document.querySelector("service-worker")!;
    let message = {};
    sw.addEventListener("message", (e) => {
      message = (e as MessageEvent).data;
    });
    document.body.removeChild(sw);
    const event = new MessageEvent("message", { data: "hello" });
    navigator.serviceWorker.dispatchEvent(event);
    expect(message).to.not.equal("hello");
    expect(sw.isConnected).to.be.false;
  });

  afterAll(() => {
    Object.defineProperty(navigator, "serviceWorker", {
      value: actualServiceWorker,
    });
  });
});
