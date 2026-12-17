import "@excom/nucleus-kit";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  fixture,
  it,
  spyFetch,
  vi,
  wait,
} from "@excom/nucleus-test";
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

const CDN = path.resolve(import.meta.dirname, "../../templates/cdn");
const ORIGIN = "http://localhost:5181";

type Listener = (event: unknown) => void;

/**
 * `mock-api/worker.js` as a browser runs it, outside one: a worker scope
 * whose listeners are kept, and Cache Storage in a map that outlives a load,
 * as the browser's does.
 */
const loadWorker = (storage = new Map<string, Response>()) => {
  const listeners: Record<string, Listener> = {};
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (type: string, listener: Listener) =>
      (listeners[type] = listener),
    skipWaiting: vi.fn(),
    clients: { claim: vi.fn(async () => {}) },
    mockApi: undefined as unknown,
  };
  const caches = {
    open: async (name: string) => ({
      match: async (key: string) => storage.get(`${name} ${key}`)?.clone(),
      put: async (key: string, response: Response) =>
        void storage.set(`${name} ${key}`, response.clone()),
    }),
  };
  const context = vm.createContext({
    self,
    caches,
    Response,
    URL,
    structuredClone,
  });
  vm.runInContext(
    readFileSync(path.join(CDN, "mock-api/worker.js"), "utf8"),
    context
  );

  /** The worker's answer to a request, or `undefined` when it lets the request through. */
  const request = async (method: string, url: string, body?: object) => {
    let answered: Promise<Response> | undefined;
    listeners.fetch({
      request: new Request(new URL(url, ORIGIN), {
        method,
        ...(body
          ? {
              body: JSON.stringify(body),
              headers: { "content-type": "application/json" },
            }
          : {}),
      }),
      respondWith: (response: Promise<Response>) => (answered = response),
    });
    const response = await answered;
    return response && { status: response.status, body: await response.json() };
  };
  return { self, listeners, request, storage };
};

describe("the stand-in API (mock-api/worker.js)", () => {
  it("controls the page as soon as it is installed", async () => {
    const { self, listeners } = loadWorker();
    listeners.install({});
    let activated: Promise<unknown> | undefined;
    listeners.activate({
      waitUntil: (promise: Promise<unknown>) => (activated = promise),
    });
    await activated;
    expect(self.skipWaiting).toHaveBeenCalled();
    expect(self.clients.claim).toHaveBeenCalled();
  });

  it("takes the page back when register.js asks, and on no other message", async () => {
    const { self, listeners } = loadWorker();
    const waitUntil = vi.fn();
    listeners.message({ data: "hello", waitUntil });
    expect(self.clients.claim).not.toHaveBeenCalled();
    listeners.message({ data: "claim", waitUntil });
    expect(self.clients.claim).toHaveBeenCalledTimes(1);
    expect(waitUntil).toHaveBeenCalledTimes(1);
  });

  it("starts from the seed and keeps every write, across loads", async () => {
    const { request, storage } = loadWorker();
    const seed = (await request("GET", "/api/todos"))!.body;
    expect(seed).toHaveLength(4);
    expect((await request("GET", "/api/todos?_limit=2"))!.body).toEqual(
      seed.slice(0, 2)
    );

    expect(
      await request("POST", "/api/todos", {
        title: "Ship it",
        completed: false,
      })
    ).toEqual({
      status: 201,
      body: { userId: 1, id: 5, title: "Ship it", completed: false },
    });
    // a form's method arrives as written: fetch upper-cases only the standard ones
    expect(
      await request("patch", "/api/todos/2", {
        completed: true,
        title: "Renamed",
      })
    ).toEqual({
      status: 200,
      body: { ...seed[1], completed: true, title: "Renamed" },
    });
    expect(await request("DELETE", "/api/todos/1")).toEqual({
      status: 200,
      body: {},
    });

    const reloaded = loadWorker(storage);
    const todos = (await reloaded.request("GET", "/api/todos"))!.body;
    expect(todos.map(({ id }: { id: number }) => id)).toEqual([2, 3, 4, 5]);
    expect((await reloaded.request("GET", "/api/todos/2"))!.body.title).toBe(
      "Renamed"
    );
    expect(
      (await reloaded.request("PUT", "/api/todos/3", { title: "Replaced" }))!
        .body
    ).toEqual({
      userId: 1,
      id: 3,
      title: "Replaced",
      completed: false,
    });
  });

  it("gives two quick writes different ids", async () => {
    const { request } = loadWorker();
    const [first, second] = await Promise.all([
      request("POST", "/api/todos", { title: "One" }),
      request("POST", "/api/todos", { title: "Two" }),
    ]);
    expect([first!.body.id, second!.body.id]).toEqual([5, 6]);
  });

  it("answers what it does not know with 404 / 405, and lets other requests through", async () => {
    const { request } = loadWorker();
    expect(await request("GET", "/api/todos/99")).toEqual({
      status: 404,
      body: { message: "not found" },
    });
    expect(
      (await request("PATCH", "/api/todos/99", { title: "x" }))!.status
    ).toBe(404);
    expect(await request("DELETE", "/api/todos/99")).toEqual({
      status: 200,
      body: {},
    });
    expect((await request("GET", "/api/users"))!.status).toBe(404);
    expect((await request("OPTIONS", "/api/todos"))!.status).toBe(405);
    expect(await request("GET", "/todo-app.css")).toBeUndefined();
    expect(await request("GET", "https://unpkg.com/api/todos")).toBeUndefined();
  });
});

describe("starting the stand-in API (mock-api/register.js)", () => {
  const run = (navigator: object) =>
    vm.runInNewContext(
      readFileSync(path.join(CDN, "mock-api/register.js"), "utf8"),
      { navigator }
    );

  it("registers the worker, then asks it for control", async () => {
    const active = { postMessage: vi.fn() };
    const register = vi.fn();
    run({ serviceWorker: { register, ready: Promise.resolve({ active }) } });
    expect(register).toHaveBeenCalledWith("/service-worker.js");
    await vi.waitFor(() =>
      expect(active.postMessage).toHaveBeenCalledWith("claim")
    );
  });

  it("does nothing where the browser has no service workers", () => {
    expect(() => run({})).not.toThrow();
  });
});

/** `navigator.serviceWorker` with no worker in control yet (`ready` alone does not mean control). */
const fakeServiceWorker = (controller: unknown = null) => {
  const target = new EventTarget();
  return Object.assign(target, {
    ready: Promise.resolve({ scope: `${ORIGIN}/` }),
    controller,
  });
};

describe("the list waits for the stand-in API (mock-api/mock-api.quark)", () => {
  const actual = navigator.serviceWorker;
  let serviceWorker: ReturnType<typeof fakeServiceWorker>;
  const mount = (controller?: unknown) => {
    serviceWorker = fakeServiceWorker(controller);
    Object.defineProperty(navigator, "serviceWorker", {
      value: serviceWorker,
      configurable: true,
    });
    const sheet = readFileSync(
      path.join(CDN, "mock-api/mock-api.quark"),
      "utf8"
    );
    const root = fixture(
      `<div><service-worker></service-worker><quark-sheet>${sheet}</quark-sheet><provider-fetch api-url="/api/todos" is-paused></provider-fetch></div>`
    );
    return root.querySelector("provider-fetch")!;
  };

  beforeEach(() =>
    spyFetch({ body: "[]", headers: { "content-type": "application/json" } })
  );
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
    Object.defineProperty(navigator, "serviceWorker", {
      value: actual,
      configurable: true,
    });
  });

  it("reads once the worker takes control of a first visit, not before", async () => {
    const list = mount();
    await wait(50);
    expect(fetch).not.toHaveBeenCalled();
    expect(list.hasAttribute("is-paused")).toBe(true);

    serviceWorker.controller = {};
    serviceWorker.dispatchEvent(new Event("controllerchange"));
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    expect(list.hasAttribute("is-paused")).toBe(false);
  });

  it("reads at once when the worker already controls the page", async () => {
    const list = mount({});
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    expect(list.hasAttribute("is-paused")).toBe(false);
  });
});
