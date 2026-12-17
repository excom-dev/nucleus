import { FetchableElement } from "../../index";
import {
  afterEach,
  describe,
  expect,
  fixture,
  it,
  spyFetch,
  vi,
  wait,
  waitForEvent,
} from "@excom/nucleus-test";
import { KitLogger } from "@excom/kit-logger";

const TAG = "fetchable-lifecycle-test";
if (!customElements.get(TAG)) {
  FetchableElement.define(TAG);
}

// Lifecycle events use the base's config tag (`noop-tag`), not the defined tag.
const EVT = (name: string) => `noop-tag-${name}`;

const abortError = () =>
  new DOMException("The operation was aborted.", "AbortError");

/** A fetch stub that only settles when its signal aborts (rejects `AbortError`). */
const spyAbortableFetch = () =>
  vi.spyOn(globalThis, "fetch").mockImplementation(
    (_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(abortError()));
      }),
  );

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

describe("FetchableElement fetch lifecycle", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
    KitLogger.unsuppress();
  });

  it("emits loading, then success with the parsed JSON provision", async () => {
    spyFetch({ body: JSON.stringify({ ok: 1 }) });
    const el = fixture<any>(`<${TAG}></${TAG}>`);

    const loading = waitForEvent(el, EVT("loading"));
    const provisioned = waitForEvent(el, "neutron-provision");
    let successDetail: any;
    el.addEventListener(EVT("success"), (e: CustomEvent) => {
      successDetail = e.detail;
    });

    await waitForEvent(el, EVT("success"), () => {
      el.doFetch(["/api/json-ok", { method: "GET" }]);
    });
    await loading;
    await provisioned;

    expect(el).dom.to.equalTag(`<${TAG} is-success did-load></${TAG}>`);
    expect(el.isLoading).toBe(false);
    expect(el.fetchPromise).toBeNull();
    expect(el.provision.status).toBe(200);
    expect(el.provision.ok).toBe(true);
    expect(el.provision.body).toEqual({ ok: 1 });
    expect(el.provision.headers).toEqual(
      expect.arrayContaining([["content-type", "application/json"]]),
    );
    expect(successDetail).toBe(el.provision);
  });

  it("reads the body as text when the response is not JSON", async () => {
    spyFetch({
      body: "plain text",
      headers: new Headers({ "content-type": "text/plain" }),
    });
    const el = fixture<any>(`<${TAG}></${TAG}>`);

    await waitForEvent(el, EVT("success"), () => {
      el.doFetch(["/api/text", {}]);
    });

    expect(el.provision.body).toBe("plain text");
  });

  it("reads the body as text when the response has no content-type", async () => {
    spyFetch({ body: "untyped", headers: new Headers() });
    const el = fixture<any>(`<${TAG}></${TAG}>`);

    await waitForEvent(el, EVT("success"), () => {
      el.doFetch(["/api/untyped", {}]);
    });

    expect(el.provision.body).toBe("untyped");
  });

  it("sets is-loading while the request is in flight", () => {
    spyAbortableFetch();
    const el = fixture<any>(`<${TAG}></${TAG}>`);
    el.doFetch(["/api/slow", {}]);
    expect(el).dom.to.equalTag(`<${TAG} is-loading></${TAG}>`);
    expect(el.fetchPromise).toBeInstanceOf(Promise);
  });

  it("emits error with the response payload on a non-2xx status", async () => {
    KitLogger.suppress();
    spyFetch({ status: 500, body: JSON.stringify({ reason: "boom" }) });
    const el = fixture<any>(`<${TAG}></${TAG}>`);

    let errorDetail: any;
    el.addEventListener(EVT("error"), (e: CustomEvent) => {
      errorDetail = e.detail;
    });

    await waitForEvent(el, EVT("error"), () => {
      el.doFetch(["/api/server-error", {}]);
    });

    expect(el).dom.to.equalTag(`<${TAG} is-error></${TAG}>`);
    expect(el.isLoading).toBe(false);
    expect(el.fetchPromise).toBeNull();
    expect(el.provision.status).toBe(500);
    expect(el.provision.ok).toBe(false);
    expect(el.provision.body).toEqual({ reason: "boom" });
    expect(errorDetail).toBe(el.provision);
  });

  it("emits error with { message, stack } when fetch itself throws", async () => {
    KitLogger.suppress();
    vi.spyOn(globalThis, "fetch").mockImplementation(() =>
      Promise.reject(new TypeError("Failed to fetch")),
    );
    const el = fixture<any>(`<${TAG}></${TAG}>`);

    await waitForEvent(el, EVT("error"), () => {
      el.doFetch(["/api/network-down", {}]);
    });

    expect(el).dom.to.equalTag(`<${TAG} is-error></${TAG}>`);
    expect(el.provision.message).toBe("Failed to fetch");
    expect(el.provision.stack).toBeDefined();
  });

  it("cancelling an in-flight request clears state without an error event", async () => {
    spyAbortableFetch();
    const el = fixture<any>(`<${TAG}></${TAG}>`);
    const onError = vi.fn();
    const onSuccess = vi.fn();
    el.addEventListener(EVT("error"), onError);
    el.addEventListener(EVT("success"), onSuccess);

    el.doFetch(["/api/cancel-me", {}]);
    const { signal } = el.abortController;
    expect(el.isLoading).toBe(true);

    el.setCanceledState();
    await wait(10);

    expect(signal.aborted).toBe(true);
    expect(el).dom.to.equalTag(`<${TAG}></${TAG}>`);
    expect(el.fetchPromise).toBeNull();
    expect(el.provision).toBeFalsy();
    expect(onError).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("a replacing request aborts the first and resolves with the second response", async () => {
    let nthCall = 0;
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation((_url, init) => {
        nthCall++;
        if (nthCall === 1) {
          return new Promise((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () =>
              reject(abortError()),
            );
          });
        }
        return Promise.resolve(jsonResponse({ call: nthCall }));
      });
    const el = fixture<any>(`<${TAG}></${TAG}>`);

    el.doFetch(["/api/first", {}]);
    const firstSignal = el.abortController.signal;

    await waitForEvent(el, EVT("success"), () => {
      el.doFetch(["/api/second", {}]);
    });

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(firstSignal.aborted).toBe(true);
    expect(el.provision.body).toEqual({ call: 2 });
    expect(el).dom.to.equalTag(`<${TAG} is-success did-load></${TAG}>`);
  });

  it("aborts the in-flight request when disconnected", async () => {
    spyAbortableFetch();
    const el = fixture<any>(`<${TAG}></${TAG}>`);
    const onError = vi.fn();
    el.addEventListener(EVT("error"), onError);

    el.doFetch(["/api/disconnect", {}]);
    const { signal } = el.abortController;
    expect(el.isLoading).toBe(true);

    el.remove();
    await wait(10);

    expect(signal.aborted).toBe(true);
    expect(el.fetchPromise).toBeNull();
    expect(el.isLoading).toBe(false);
    expect(onError).not.toHaveBeenCalled();
  });

  it("a refresh keeps did-load and the previous provision until it answers", async () => {
    let answer!: (response: Response) => void;
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse({ n: 1 }))
      .mockImplementationOnce(
        () => new Promise((resolve) => (answer = resolve)),
      );
    const el = fixture<any>(`<${TAG}></${TAG}>`);
    await waitForEvent(el, EVT("success"), () => {
      el.doFetch(["/api/list", {}]);
    });

    el.doFetch(["/api/list", {}]);
    expect(el).dom.to.equalTag(`<${TAG} is-loading did-load></${TAG}>`);
    expect(el.provision.body).toEqual({ n: 1 });

    await waitForEvent(el, EVT("success"), () => {
      answer(jsonResponse({ n: 2 }));
    });
    expect(el).dom.to.equalTag(`<${TAG} is-success did-load></${TAG}>`);
    expect(el.provision.body).toEqual({ n: 2 });
  });

  it("a failure after success clears did-load and publishes the error", async () => {
    KitLogger.suppress();
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse({ n: 1 }))
      .mockResolvedValueOnce(jsonResponse({ reason: "down" }, 503));
    const el = fixture<any>(`<${TAG}></${TAG}>`);
    await waitForEvent(el, EVT("success"), () => {
      el.doFetch(["/api/list", {}]);
    });
    await waitForEvent(el, EVT("error"), () => {
      el.doFetch(["/api/list", {}]);
    });

    expect(el).dom.to.equalTag(`<${TAG} is-error></${TAG}>`);
    expect(el.provision.status).toBe(503);
    expect(el.provision.body).toEqual({ reason: "down" });
  });

  it("serialises the body and forwards method, headers and signal to fetch", async () => {
    const fetchSpy = spyFetch({ body: JSON.stringify({ saved: true }) });
    const el = fixture<any>(`<${TAG}></${TAG}>`);

    await waitForEvent(el, EVT("success"), () => {
      el.doFetch([
        "/api/items",
        {
          method: "POST",
          body: { name: "widget" } as unknown as BodyInit,
          headers: { "X-Test": "1" },
        },
      ]);
    });

    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/items");
    expect(init.method).toBe("POST");
    expect(init.body).toBe(JSON.stringify({ name: "widget" }));
    expect(init.headers).toEqual({ "X-Test": "1" });
    expect(init.signal).toBeDefined();
    expect(init.signal!.aborted).toBe(false);
  });

  it("sends no body when the request init has none", async () => {
    const fetchSpy = spyFetch({ body: "{}" });
    const el = fixture<any>(`<${TAG}></${TAG}>`);

    await waitForEvent(el, EVT("success"), () => {
      el.doFetch(["/api/no-body", { method: "GET" }]);
    });

    const [, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(init.body).toBeUndefined();
  });
});

describe("FetchableElement console output", () => {
  const level = KitLogger.level;
  const spyConsole = () => ({
    error: vi.spyOn(console, "error").mockImplementation(() => {}),
    warn: vi.spyOn(console, "warn").mockImplementation(() => {}),
    log: vi.spyOn(console, "log").mockImplementation(() => {}),
  });

  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
    KitLogger.level = level;
  });

  it.each([404, 422, 500])(
    "a %i response logs one warning and nothing else",
    async (status) => {
      KitLogger.level = 2;
      const lines = spyConsole();
      spyFetch({ status, body: JSON.stringify({ reason: "no" }) });
      const el = fixture<any>(`<${TAG}></${TAG}>`);
      await waitForEvent(el, EVT("error"), () => {
        el.doFetch(["/api/status", {}]);
      });

      expect(lines.warn).toHaveBeenCalledTimes(1);
      expect(lines.warn.mock.calls[0]).toContainEqual(
        expect.objectContaining({ status }),
      );
      expect(lines.error).not.toHaveBeenCalled();
      expect(lines.log).not.toHaveBeenCalled();
    },
  );

  it("an error status is silent at the default level", async () => {
    KitLogger.level = 1;
    const lines = spyConsole();
    spyFetch({ status: 404, body: "{}" });
    const el = fixture<any>(`<${TAG}></${TAG}>`);
    await waitForEvent(el, EVT("error"), () => {
      el.doFetch(["/api/missing", {}]);
    });

    expect(lines.warn).not.toHaveBeenCalled();
    expect(lines.error).not.toHaveBeenCalled();
  });

  it.each([
    ["network", async () => Promise.reject(new TypeError("Failed to fetch"))],
    [
      "parse",
      async () =>
        new Response("{broken", {
          headers: { "content-type": "application/json" },
        }),
    ],
  ])("a %s failure logs one error", async (_, respond) => {
    KitLogger.level = 2;
    const lines = spyConsole();
    vi.spyOn(globalThis, "fetch").mockImplementation(respond);
    const el = fixture<any>(`<${TAG}></${TAG}>`);
    await waitForEvent(el, EVT("error"), () => {
      el.doFetch(["/api/broken", {}]);
    });

    expect(lines.error).toHaveBeenCalledTimes(1);
    expect(lines.warn).not.toHaveBeenCalled();
    expect(el.provision.message).toBeTruthy();
  });

  it("an abort logs nothing", async () => {
    KitLogger.level = 2;
    const lines = spyConsole();
    spyAbortableFetch();
    const el = fixture<any>(`<${TAG}></${TAG}>`);
    el.doFetch(["/api/cancel-me", {}]);
    el.setCanceledState();
    await wait(10);

    expect(lines.error).not.toHaveBeenCalled();
    expect(lines.warn).not.toHaveBeenCalled();
    expect(lines.log).not.toHaveBeenCalled();
  });
});

describe("FetchableElement getFetchArgs", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("defaults api-url to an empty string resolved against the origin", () => {
    const el = fixture<any>(`<${TAG}></${TAG}>`);
    expect(el.apiUrl).toBe("");
    const [url] = el.getFetchArgs();
    expect(url).toBe(new URL("", window.location.origin).toString());
  });

  it("custom fetch args take priority over attributes", () => {
    const el = fixture<any>(
      `<${TAG} api-url="/api/base" api-method="get"></${TAG}>`,
    );
    const [url, init] = el.getFetchArgs([
      "/api/custom",
      { method: "post", headers: { "X-Custom": "1" } },
    ]);
    expect(url).toContain("/api/custom");
    expect(url).not.toContain("/api/base");
    expect(init.method).toBe("POST");
    expect(init.headers["X-Custom"]).toBe("1");
    expect(init.headers.Accept).toBe("application/json");
    expect(init.body).toBeDefined();
  });

  it("custom init without a url keeps the attribute url", () => {
    const el = fixture<any>(`<${TAG} api-url="/api/base"></${TAG}>`);
    const [url, init] = el.getFetchArgs([undefined, { redirect: "error" }]);
    expect(url).toContain("/api/base");
    expect(init.redirect).toBe("error");
  });

  it("keeps a body supplied through custom fetch args", () => {
    const el = fixture<any>(
      `<${TAG} api-url="/api/items" form-ref=":scope form">
        <form><input name="ignored" value="1" /></form>
      </${TAG}>`,
    );
    const [, init] = el.getFetchArgs([
      undefined,
      { method: "post", body: "raw-body" },
    ]);
    expect(init.method).toBe("POST");
    expect(init.body).toBe("raw-body");
  });

  it("an empty api-method sends no body", () => {
    const el = fixture<any>(`<${TAG} api-url="/api/items"></${TAG}>`);
    el.apiMethod = "";
    const [, init] = el.getFetchArgs();
    expect(init.method).toBe("");
    expect(init.body).toBeUndefined();
    expect(init.headers["Content-Type"]).toBeUndefined();
  });

  it("has-body forces a body (and Content-Type) on a GET request", () => {
    const el = fixture<any>(
      `<${TAG} api-url="/api/items" has-body form-ref=":scope form">
        <form><input name="q" value="1" /></form>
      </${TAG}>`,
    );
    const [url, init] = el.getFetchArgs();
    expect(init.method).toBe("GET");
    expect(init.body).toEqual({ q: "1" });
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(url).not.toContain("q=1");
  });

  it("merges the payload into query params when there is no body", () => {
    const el = fixture<any>(
      `<${TAG} api-url="/api/items" form-ref=":scope form">
        <form><input name="q" value="1" /><input name="page" value="2" /></form>
      </${TAG}>`,
    );
    const [url, init] = el.getFetchArgs();
    expect(url).toContain("q=1");
    expect(url).toContain("page=2");
    expect(init.body).toBeUndefined();
    expect(init.headers["Content-Type"]).toBeUndefined();
  });

  it("drops headers and credentials that are cleared to empty strings", () => {
    const el = fixture<any>(
      `<${TAG} api-url="/api/items" api-method="post"></${TAG}>`,
    );
    el.headerAccept = "";
    el.headerContentType = "";
    el.fetchCredentials = "";
    const [, init] = el.getFetchArgs();
    expect(init.method).toBe("POST");
    expect(init.headers.Accept).toBeUndefined();
    expect(init.headers["Content-Type"]).toBeUndefined();
    expect(init.credentials).toBeUndefined();
  });

  it("passes fetch-redirect and a custom Content-Type through", () => {
    const el = fixture<any>(
      `<${TAG} api-url="/api/items" api-method="put" fetch-redirect="manual" header-content-type="text/plain"></${TAG}>`,
    );
    const [, init] = el.getFetchArgs();
    expect(init.redirect).toBe("manual");
    expect(init.headers["Content-Type"]).toBe("text/plain");
  });

  it("sources action, method, enctype and fields from an external form-ref", () => {
    document.body.innerHTML = `
      <form id="ext-form" action="/api/from-form" method="post" enctype="multipart/form-data">
        <input name="title" value="hello" />
      </form>
      <${TAG} api-url="/api/ignored" form-ref="#ext-form"></${TAG}>
    `;
    const el = document.querySelector(TAG) as any;
    expect(el.getFormElement()).toBe(document.getElementById("ext-form"));

    const [url, init] = el.getFetchArgs();
    expect(url).toContain("/api/from-form");
    expect(url).not.toContain("/api/ignored");
    expect(init.method).toBe("POST");
    // multipart: the browser sets `Content-Type` (with its boundary)
    expect(init.headers["Content-Type"]).toBeUndefined();
    expect(init.body).toBeInstanceOf(FormData);
    expect(init.body.get("title")).toBe("hello");
  });

  it("falls back to attribute url and method when the form has neither", () => {
    const el = fixture<any>(
      `<${TAG} api-url="/api/attr" api-method="patch" form-ref=":scope form">
        <form><input name="a" value="b" /></form>
      </${TAG}>`,
    );
    const [url, init] = el.getFetchArgs();
    expect(url).toContain("/api/attr");
    expect(init.method).toBe("PATCH");
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(init.body).toEqual({ a: "b" });
  });

  it("getFormElement returns null when the form-ref selector matches nothing", () => {
    const el = fixture<any>(`<${TAG} form-ref="#no-such-form"></${TAG}>`);
    expect(el.getFormElement()).toBeNull();
  });
});

describe("FetchableElement getFetchArgs from a given form", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  const mount = () =>
    fixture<any>(
      `<${TAG} api-url="/api/attr" form-ref="#ref">
        <form id="ref" action="/api/ref" method="put"><input name="r" value="1" /></form>
        <form id="given" action="/api/given" method="post" enctype="text/plain">
          <input name="g" value="2" />
          <button name="op" value="save">Save</button>
          <button formaction="/api/other" formmethod="patch" formenctype="application/x-json">Other</button>
        </form>
      </${TAG}>`,
    );

  it("builds the form layer from `from.form` and looks nothing up", () => {
    const el = mount();
    const getFormElement = vi.spyOn(el, "getFormElement");
    const given = el.querySelector("#given");
    const [url, init] = el.getFetchArgs(undefined, { form: given });
    expect(getFormElement).not.toHaveBeenCalled();
    expect(url).toBe("http://localhost:3000/api/given");
    expect(init.method).toBe("POST");
    expect(init.headers["Content-Type"]).toBe("text/plain");
    expect(init.body).toEqual({ g: "2" });
  });

  it("`form: null` drops the form layer, ignoring form-ref", () => {
    const [url, init] = mount().getFetchArgs(undefined, { form: null });
    expect(url).toBe("http://localhost:3000/api/attr");
    expect(init.method).toBe("GET");
  });

  it("a submitter's formaction / formmethod / formenctype beat the form's", () => {
    const el = mount();
    const given = el.querySelector("#given");
    const other = given.querySelectorAll("button")[1];
    const [url, init] = el.getFetchArgs(undefined, {
      form: given,
      submitter: other,
    });
    expect(url).toBe("http://localhost:3000/api/other");
    expect(init.method).toBe("PATCH");
    expect(init.headers["Content-Type"]).toBe("application/x-json");
  });

  it("includes a named submitter in the payload; a given payload wins", () => {
    const el = mount();
    const given = el.querySelector("#given");
    const save = given.querySelector("button");
    expect(
      el.getFetchArgs(undefined, { form: given, submitter: save })[1].body,
    ).toEqual({ g: "2", op: "save" });
    expect(
      el.getFetchArgs(undefined, { form: given, payload: { x: 1 } })[1].body,
    ).toEqual({ x: 1 });
  });

  it("custom args still beat the given form", () => {
    const el = mount();
    const given = el.querySelector("#given");
    const [url, init] = el.getFetchArgs(["/api/custom", { method: "delete" }], {
      form: given,
    });
    expect(url).toBe("http://localhost:3000/api/custom?g=2");
    expect(init.method).toBe("DELETE");
  });
});

describe("FetchableElement form encodings", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  const photo = new File(["x"], "photo.png", { type: "image/png" });
  const mount = (formAttrs: string, extra = "") => {
    const el = fixture<any>(
      `<${TAG} api-url="/api/up" form-ref=":scope form">
        <form ${formAttrs}>
          <input name="title" value="Hi" />
          <input type="file" name="photo" />
          ${extra}
        </form>
      </${TAG}>`,
    );
    // happy-dom: `FormData` reads what `files` was set to
    (el.querySelector("[type=file]") as any).files = [photo];
    return el;
  };

  it("multipart sends the form's FormData, file included, without Content-Type", async () => {
    const el = mount(`method="post" enctype="multipart/form-data"`);
    const [, init] = el.getFetchArgs();
    expect(init.body).toBeInstanceOf(FormData);
    expect(init.body.get("photo")).toBe(photo);
    expect(init.body.get("title")).toBe("Hi");
    expect(init.headers["Content-Type"]).toBeUndefined();
    expect(init.headers.Accept).toBe("application/json");

    // sent as is, never JSON-stringified
    const fetchSpy = spyFetch({ body: "{}" });
    await waitForEvent(el, EVT("success"), () => el.doFetch(["/api/up", init]));
    expect(fetchSpy.mock.calls[0][1]!.body).toBe(init.body);
  });

  it("a submitter's formenctype picks the encoding per button", () => {
    const el = mount(
      `method="post"`,
      `<button name="as" value="file" formenctype="multipart/form-data">Upload</button>
       <button name="as" value="json">Save</button>`,
    );
    const form = el.querySelector("form");
    const [upload, save] = form.querySelectorAll("button");

    const [, multipart] = el.getFetchArgs(undefined, {
      form,
      submitter: upload,
    });
    expect(multipart.body).toBeInstanceOf(FormData);
    expect(multipart.body.get("as")).toBe("file");
    expect(multipart.headers["Content-Type"]).toBeUndefined();

    const [, json] = el.getFetchArgs(undefined, { form, submitter: save });
    expect(json.body).toEqual(
      expect.objectContaining({ title: "Hi", as: "json" }),
    );
    expect(json.headers["Content-Type"]).toBe("application/json");
  });

  it("a command invoker as submitter: its formenctype counts, its name does not", () => {
    const el = mount(
      `method="post"`,
      `<button type="button" name="op" value="x" formenctype="multipart/form-data">Go</button>`,
    );
    const form = el.querySelector("form");
    const [, init] = el.getFetchArgs(undefined, {
      form,
      submitter: form.querySelector("button"),
    });
    expect(init.body).toBeInstanceOf(FormData);
    expect(init.body.has("op")).toBe(false);
    expect(init.body.get("photo")).toBe(photo);
  });

  it("URL-encoded sends the text fields as URLSearchParams, files dropped", () => {
    const el = mount(
      `method="post" enctype="application/x-www-form-urlencoded"`,
    );
    const [, init] = el.getFetchArgs();
    expect(init.body).toBeInstanceOf(URLSearchParams);
    expect(init.body.toString()).toBe("title=Hi");
    expect(init.headers["Content-Type"]).toBe(
      "application/x-www-form-urlencoded",
    );
  });

  it("a bodyless method keeps the fields in the query string, no body", () => {
    const el = mount(`enctype="multipart/form-data"`);
    const [url, init] = el.getFetchArgs();
    expect(url).toContain("title=Hi");
    expect(init.method).toBe("GET");
    expect(init.body).toBeUndefined();
    expect(init.headers["Content-Type"]).toBeUndefined();
  });

  it("an explicit body beats the form's FormData", () => {
    const el = mount(`method="post" enctype="multipart/form-data"`);
    const [, init] = el.getFetchArgs([undefined, { body: "raw" }]);
    expect(init.body).toBe("raw");
    // a custom FormData body also drops the form's Content-Type
    const custom = new FormData();
    const [, own] = el.getFetchArgs([undefined, { body: custom }]);
    expect(own.body).toBe(custom);
    expect(own.headers["Content-Type"]).toBeUndefined();
  });

  it("doFetch JSON-stringifies plain objects and arrays only", async () => {
    const el = fixture<any>(`<${TAG}></${TAG}>`);
    const fetchSpy = spyFetch({ body: "{}" });
    const params = new URLSearchParams("a=1");
    for (const body of [{ a: 1 }, [1, 2], "raw", params]) {
      await waitForEvent(el, EVT("success"), () =>
        el.doFetch(["/api/x", { method: "POST", body }]),
      );
    }
    expect(fetchSpy.mock.calls.map(([, init]) => init!.body)).toEqual([
      '{"a":1}',
      "[1,2]",
      "raw",
      params,
    ]);
  });
});
