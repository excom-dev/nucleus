import { invokeCommand } from "@excom/neutron";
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
import "../../index";

const fetchStubs = {
  success: () => ({
    status: 200,
    body: JSON.stringify({ foo: "bar" }),
  }),
  error: () => ({
    status: 500,
    body: JSON.stringify({ error: "bar" }),
  }),
};

describe("provider-fetch", () => {
  const level = KitLogger.level;
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
    KitLogger.level = level;
  });

  it("sets state attributes and fetches data", async () => {
    const providerFetch = fixture<HTMLProviderFetchElement>(
      `<provider-fetch></provider-fetch>`,
    );
    const fetchSpy = spyFetch(fetchStubs.success() as any);

    providerFetch.addEventListener("provider-fetch-loading", () => {
      expect(providerFetch).dom.to.equalTag(
        `<provider-fetch api-url="/api/test" is-loading></provider-fetch>`,
      );
      expect(providerFetch.provision).toEqual(null);
      expect(fetchSpy).toHaveBeenCalledWith(
        "http://localhost:3000/api/test",
        expect.objectContaining({
          method: "GET",
          credentials: "same-origin",
          headers: {
            Accept: "application/json",
          },
        }),
      );
    });

    providerFetch.addEventListener("provider-fetch-success", () => {
      expect(providerFetch).dom.to.equalTag(
        `<provider-fetch api-url="/api/test" is-success did-load></provider-fetch>`,
      );
      expect(providerFetch.provision?.body).toEqual({ foo: "bar" });
    });

    await waitForEvent(providerFetch, "provider-fetch-success", () => {
      providerFetch.setAttribute("api-url", "/api/test");
    });
    expect.assertions(5);
  });

  it("sets state attributes and fetches data with formRef", async () => {
    const providerFetch = fixture<HTMLProviderFetchElement>(
      `<provider-fetch form-ref="form" api-method="post" listen-for="">
        <form>
          <input type="text" name="name" value="John Doe">
          <input type="email" name="email" value="j@doe.com">
          <input type="number" name="age" value="50">
          <input type="range" name="volume" min="0" max="100" value="20">
          <input type="tel" name="phone" value="123-456-7890">
          <input type="url" name="website" value="https://example.com">
        </form>
      </provider-fetch>`,
    );
    const fetchSpy = spyFetch(fetchStubs.success() as any);

    providerFetch.addEventListener("provider-fetch-loading", () => {
      expect(providerFetch).dom.to.equalTag(
        `<provider-fetch is-loading form-ref="form" api-method="post" listen-for="" api-url="/api/test"></provider-fetch>`,
      );
      expect(providerFetch.provision).toEqual(null);
      expect(fetchSpy).toHaveBeenCalledWith(
        "http://localhost:3000/api/test",
        expect.objectContaining({
          method: "POST",
          credentials: "same-origin",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          body: expect.toSatisfy((body: string) => {
            expect(JSON.parse(body)).toEqual(
              expect.objectContaining({
                name: "John Doe",
                email: "j@doe.com",
                age: 50,
                volume: 20,
                phone: "123-456-7890",
                website: "https://example.com",
              }),
            );
            return true;
          }),
        }),
      );
    });

    providerFetch.addEventListener("provider-fetch-success", () => {
      expect(providerFetch).dom.to.equalTag(
        `<provider-fetch is-success did-load form-ref="form" api-method="post" listen-for="" api-url="/api/test"></provider-fetch>`,
      );
      expect(providerFetch.provision?.body).toEqual({ foo: "bar" });
    });

    await waitForEvent(providerFetch, "provider-fetch-success", () => {
      // a command sends the form (connecting never does)
      providerFetch.setAttribute("api-url", "/api/test");
      invokeCommand(providerFetch, "--fetch");
    });
    expect.assertions(6);
  });

  it("handles fetch error", async () => {
    const providerFetch = fixture<HTMLProviderFetchElement>(
      `<provider-fetch></provider-fetch>`,
    );
    const fetchSpy = spyFetch(fetchStubs.error as any);

    KitLogger.suppress();
    providerFetch.addEventListener("provider-fetch-loading", () => {
      expect(providerFetch).dom.to.equalTag(
        `<provider-fetch api-url="/api/test" is-loading></provider-fetch>`,
      );
      expect(providerFetch.provision).toEqual(null);
      expect(fetchSpy).toHaveBeenCalledWith(
        "http://localhost:3000/api/test",
        expect.objectContaining({
          method: "GET",
          credentials: "same-origin",
          headers: {
            Accept: "application/json",
          },
        }),
      );
    });

    providerFetch.addEventListener("provider-fetch-error", () => {
      KitLogger.unsuppress();
      expect(providerFetch).dom.to.equalTag(
        `<provider-fetch api-url="/api/test" is-error></provider-fetch>`,
      );
      expect(providerFetch.provision?.body).toEqual({ error: "bar" });
    });

    await waitForEvent(providerFetch, "provider-fetch-error", () => {
      providerFetch.setAttribute("api-url", "/api/test");
    });
    expect.assertions(5);
  });

  it("logs one line for a failed request", async () => {
    KitLogger.level = 2;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    spyFetch({ status: 404, body: "{}" });
    const providerFetch = fixture<HTMLProviderFetchElement>(
      `<provider-fetch></provider-fetch>`,
    );

    await waitForEvent(providerFetch, "provider-fetch-error", () => {
      providerFetch.setAttribute("api-url", "/api/missing");
    });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(error).not.toHaveBeenCalled();
  });

  it("interpolates params from its own attributes", async () => {
    const providerFetch = fixture<HTMLProviderFetchElement>(
      `<provider-fetch></provider-fetch>`,
    );
    const fetchSpy = spyFetch(fetchStubs.success as any);

    providerFetch.addEventListener("provider-fetch-loading", () => {
      expect(providerFetch).dom.to.equalTag(
        `<provider-fetch api-url="/api/users/123" is-loading></provider-fetch>`,
      );
      expect(providerFetch.provision).toEqual(null);
    });

    providerFetch.addEventListener("provider-fetch-success", () => {
      expect(providerFetch).dom.to.equalTag(
        `<provider-fetch api-url="/api/users/123" is-success did-load></provider-fetch>`,
      );
      expect(providerFetch.provision?.body).toEqual({ foo: "bar" });
      const calledUrl = fetchSpy.mock.calls[0][0] as string;
      expect(calledUrl).toBe("http://localhost:3000/api/users/123");
    });

    await waitForEvent(providerFetch, "provider-fetch-success", () => {
      providerFetch.setAttribute("api-url", "/api/users/123");
    });
    expect.assertions(5);
  });

  it("aborts existing fetch when new one is triggered", async () => {
    const providerFetch = fixture<HTMLProviderFetchElement>(
      `<provider-fetch></provider-fetch>`,
    );
    spyFetch(fetchStubs.success as any);

    providerFetch.addEventListener("provider-fetch-loading", () => {
      expect(providerFetch).dom.to.equalTag(
        `<provider-fetch api-url="/api/test" is-loading></provider-fetch>`,
      );
    });
    let secondFetch = false;
    providerFetch.addEventListener("provider-fetch-success", () => {
      expect(secondFetch).toBe(true);
    });
    await waitForEvent(providerFetch, "provider-fetch-success", () => {
      providerFetch.setAttribute("api-url", "/api/test");
      secondFetch = true;
      invokeCommand(providerFetch, "--fetch");
    });
    expect.assertions(3);
  });
});

describe("provider-fetch triggers and forms", () => {
  const level = KitLogger.level;
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
    KitLogger.level = level;
  });

  // the fetch is the default action of `provider-fetch-submit`: a task later.
  // With a spy, wait until it has been called (slow CI machines need more than a
  // fixed few ms); without one, give a fetch that must not happen time to show.
  const settle = (spy?: { mock: { calls: unknown[] } }, calls = 1) =>
    spy
      ? vi.waitFor(() => {
          if (spy.mock.calls.length < calls) throw new Error("fetch not called yet");
        })
      : wait(5);
  const ok = () => spyFetch({ status: 200, body: "{}" });
  const call = (spy: ReturnType<typeof ok>, i = 0) => {
    const [url, init] = spy.mock.calls[i] as [string, RequestInit];
    return {
      url,
      method: init.method,
      body: init.body ? JSON.parse(init.body as string) : undefined,
    };
  };
  const submit = (form: HTMLFormElement, submitter?: HTMLElement) => {
    const event = new SubmitEvent("submit", {
      bubbles: true,
      cancelable: true,
      submitter: submitter ?? null,
    });
    form.dispatchEvent(event);
    return event;
  };

  it("fetches api-url on connect, without a deeper form's fields", async () => {
    const fetchSpy = ok();
    fixture(`<provider-fetch api-url="/api/list">
      <div><form action="/api/add" method="post"><input name="q" value="x"></form></div>
    </provider-fetch>`);
    await settle(fetchSpy);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(call(fetchSpy)).toEqual({
      url: "http://localhost:3000/api/list",
      method: "GET",
      body: undefined,
    });
  });

  it("connecting never sends a form: a direct-child POST form sends no POST", async () => {
    const fetchSpy = ok();
    fixture(`<provider-fetch api-url="/api/list">
      <form action="/api/add" method="post"><input name="q" value="x"></form>
    </provider-fetch>`);
    await settle(fetchSpy);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(call(fetchSpy)).toEqual({
      url: "http://localhost:3000/api/list",
      method: "GET",
      body: undefined,
    });
  });

  it("a form-only provider (no api-url) sends nothing on connect", async () => {
    const fetchSpy = ok();
    fixture(`<provider-fetch><form action="/api/add" method="post"><input name="q" value="x"></form></provider-fetch>`);
    await settle();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("a filter form (change lifecycle:connected): connect without its query, change with it", async () => {
    const fetchSpy = ok();
    const el = fixture<HTMLProviderFetchElement>(`<provider-fetch api-url="/api/search" listen-for="change lifecycle:connected">
      <form><input name="q" value="milk"></form>
    </provider-fetch>`);
    await settle(fetchSpy);
    el.querySelector("input")!.value = "eggs";
    el.querySelector("input")!.dispatchEvent(new Event("change", { bubbles: true }));
    await settle(fetchSpy, 2);
    expect(fetchSpy.mock.calls.map(([url]) => url)).toEqual([
      "http://localhost:3000/api/search",
      "http://localhost:3000/api/search?q=eggs",
    ]);
  });

  it("a form wrapped in super-form is not its form: no body, native submit kept", async () => {
    const fetchSpy = ok();
    vi.spyOn(KitLogger, "warn").mockImplementation(() => {});
    const el = fixture<HTMLProviderFetchElement>(`<provider-fetch listen-for="submit">
      <super-form><form action="/api/todos" method="post"><input name="t" value="1"></form></super-form>
    </provider-fetch>`);
    const event = submit(el.querySelector("form")!);
    await settle();
    expect(event.defaultPrevented).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("form-ref names a wrapped form: submit sends it", async () => {
    const fetchSpy = ok();
    const el = fixture<HTMLProviderFetchElement>(`<provider-fetch listen-for="submit" form-ref=":scope > super-form > form">
      <super-form><form action="/api/todos" method="post"><input name="t" value="1"></form></super-form>
    </provider-fetch>`);
    const event = submit(el.querySelector("form")!);
    await settle(fetchSpy);
    expect(event.defaultPrevented).toBe(true);
    expect(call(fetchSpy)).toEqual({
      url: "http://localhost:3000/api/todos",
      method: "POST",
      body: { t: "1" },
    });
  });

  it("form-ref matching no form: no request, is-error, provider-fetch-error, console error", async () => {
    const fetchSpy = ok();
    const error = vi.spyOn(KitLogger, "error").mockImplementation(() => {});
    const el = fixture<HTMLProviderFetchElement>(
      `<provider-fetch api-url="/api/a" listen-for="" form-ref="#nope"></provider-fetch>`,
    );
    const onError = vi.fn();
    el.addEventListener("provider-fetch-error", onError);
    invokeCommand(el, "--fetch");
    await settle();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(el.isError).toBe(true);
    expect(onError).toHaveBeenCalledOnce();
    expect(el.provision).toMatchObject({ message: expect.stringContaining("matches no <form>") });
    expect(error).toHaveBeenCalledOnce();
  });

  it("a missing form-ref form aborts the request in flight (latest wins)", async () => {
    vi.spyOn(KitLogger, "error").mockImplementation(() => {});
    const fetchSpy = spyFetch({ status: 200, body: "{}" }, 50);
    const el = fixture<HTMLProviderFetchElement>(
      `<provider-fetch api-url="/api/a" listen-for="lifecycle:connected"></provider-fetch>`,
    );
    await settle();
    expect(el.isLoading).toBe(true);
    const { signal } = fetchSpy.mock.calls[0][1] as RequestInit;
    el.setAttribute("form-ref", "#nope");
    invokeCommand(el, "--fetch");
    await settle();
    expect(signal!.aborted).toBe(true);
    await wait(80); // past the mock's answer: the old request must not land
    expect(el.isLoading).toBe(false);
    expect(el.isError).toBe(true);
  });

  it("a paused provider does nothing on its automatic fires: no form lookup, no error, no abort", async () => {
    const error = vi.spyOn(KitLogger, "error").mockImplementation(() => {});
    const fetchSpy = spyFetch({ status: 200, body: "{}" }, 50);
    fixture(`<provider-fetch api-url="/api/a" is-paused form-ref="#nope"></provider-fetch>`);
    await settle();
    expect(error).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();

    const el = fixture<HTMLProviderFetchElement>(`<provider-fetch api-url="/api/a"></provider-fetch>`);
    await settle();
    const { signal } = fetchSpy.mock.calls[0][1] as RequestInit;
    el.setAttribute("form-ref", "#nope");
    el.setAttribute("is-paused", "");
    el.setAttribute("api-url", "/api/b");
    await settle();
    expect(error).not.toHaveBeenCalled();
    expect(signal!.aborted).toBe(false);
    await waitForEvent(el, "provider-fetch-success");
  });

  it("--fetch from a button in another form sends its own form, not that one", async () => {
    const fetchSpy = ok();
    const el = fixture<HTMLProviderFetchElement>(`<provider-fetch id="p" listen-for="">
      <form action="/api/own" method="post"><input name="own" value="1"></form>
      <div><form action="/api/other" method="post"><input name="other" value="2"><button type="button" command="--fetch" commandfor="p"></button></form></div>
    </provider-fetch>`);
    invokeCommand(el, "--fetch", el.querySelector("button"));
    await settle(fetchSpy);
    expect(call(fetchSpy)).toEqual({
      url: "http://localhost:3000/api/own",
      method: "POST",
      body: { own: "1" },
    });
  });

  it("listen-for=submit sends the form to its action / method and prevents the native submit", async () => {
    const fetchSpy = ok();
    const el = fixture<HTMLProviderFetchElement>(`<provider-fetch listen-for="submit">
      <form action="/api/todos" method="post"><input name="title" value="Milk"><input type="number" name="qty" value="2"></form>
    </provider-fetch>`);
    await settle();
    expect(fetchSpy).not.toHaveBeenCalled();
    const event = submit(el.querySelector("form")!);
    expect(event.defaultPrevented).toBe(true);
    await settle(fetchSpy);
    expect(call(fetchSpy)).toEqual({
      url: "http://localhost:3000/api/todos",
      method: "POST",
      body: { title: "Milk", qty: 2 },
    });
  });

  it("a submitter's formaction / formmethod and name / value are sent", async () => {
    const fetchSpy = ok();
    const el = fixture<HTMLProviderFetchElement>(`<provider-fetch listen-for="submit">
      <form action="/api/todos" method="post">
        <input name="id" value="7">
        <button name="intent" value="archive" formaction="/api/todos/7" formmethod="put">Archive</button>
      </form>
    </provider-fetch>`);
    submit(el.querySelector("form")!, el.querySelector("button")!);
    await settle(fetchSpy);
    expect(call(fetchSpy)).toEqual({
      url: "http://localhost:3000/api/todos/7",
      method: "PUT",
      body: { id: "7", intent: "archive" },
    });
  });

  it("a verb command inside a form sends that form with the verb's method", async () => {
    const fetchSpy = ok();
    const el = fixture<HTMLProviderFetchElement>(`<provider-fetch id="p" listen-for="">
      <form action="/api/todos/7" method="post">
        <input name="title" value="Eggs">
        <button type="button" command="--put" commandfor="p">Save</button>
      </form>
    </provider-fetch>`);
    invokeCommand(el, "--put", el.querySelector("button"));
    await settle(fetchSpy);
    expect(call(fetchSpy)).toEqual({
      url: "http://localhost:3000/api/todos/7",
      method: "PUT",
      body: { title: "Eggs" },
    });
  });

  it("--fetch keeps the configured method: the form's beats api-method", async () => {
    const fetchSpy = ok();
    const el = fixture<HTMLProviderFetchElement>(`<provider-fetch listen-for="" api-method="delete">
      <form action="/api/todos" method="post"><input name="t" value="1"></form>
    </provider-fetch>`);
    const button = document.createElement("button");
    el.querySelector("form")!.append(button);
    invokeCommand(el, "--fetch", button);
    await settle(fetchSpy);
    expect(call(fetchSpy).method).toBe("POST");
  });

  it("--delete outside any form uses api-url and puts no body", async () => {
    const fetchSpy = ok();
    const el = fixture<HTMLProviderFetchElement>(
      `<provider-fetch listen-for="" api-url="/api/todos/7"></provider-fetch>`,
    );
    invokeCommand(el, "--delete");
    await settle(fetchSpy);
    expect(call(fetchSpy)).toEqual({
      url: "http://localhost:3000/api/todos/7",
      method: "DELETE",
      body: undefined,
    });
  });

  it("form-ref: a command sends the named form, as query params for a GET; connect does not", async () => {
    const fetchSpy = ok();
    const el = fixture(`<section>
      <form id="filters"><input name="q" value="milk"></form>
      <provider-fetch api-url="/api/search" form-ref="#filters"></provider-fetch>
    </section>`).querySelector("provider-fetch")!;
    // wait for each request: a late one would land in the next test's spy
    await settle(fetchSpy);
    invokeCommand(el, "--fetch");
    await settle(fetchSpy, 2);
    expect(fetchSpy.mock.calls.map(([url]) => url)).toEqual([
      "http://localhost:3000/api/search",
      "http://localhost:3000/api/search?q=milk",
    ]);
  });

  it("is-paused holds automatic fetches only; unpausing fetches", async () => {
    const fetchSpy = ok();
    const el = fixture<HTMLProviderFetchElement>(`<provider-fetch api-url="/api/a" is-paused listen-for="submit lifecycle:connected">
      <form><input name="x" value="1"></form>
    </provider-fetch>`);
    el.setAttribute("api-url", "/api/b");
    await settle();
    expect(fetchSpy).not.toHaveBeenCalled();
    submit(el.querySelector("form")!);
    await settle(fetchSpy);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    invokeCommand(el, "--fetch");
    await settle(fetchSpy, 2);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    el.removeAttribute("is-paused");
    await settle(fetchSpy, 3);
    expect(fetchSpy).toHaveBeenCalledTimes(3);
    // an automatic fire never sends its form
    expect(call(fetchSpy, 2).url).toBe("http://localhost:3000/api/b");
  });

  it("without any URL: silent on connect, warns for a command, never fetches", async () => {
    const fetchSpy = ok();
    const warn = vi.spyOn(KitLogger, "warn").mockImplementation(() => {});
    const el = fixture<HTMLProviderFetchElement>(`<provider-fetch></provider-fetch>`);
    expect(warn).not.toHaveBeenCalled();
    invokeCommand(el, "--fetch");
    await settle();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("refetches on a real reconnect", async () => {
    const fetchSpy = ok();
    const el = fixture<HTMLProviderFetchElement>(
      `<provider-fetch api-url="/api/a"></provider-fetch>`,
    );
    const host = el.parentElement!;
    await waitForEvent(el, "provider-fetch-success");
    el.remove();
    await settle();
    host.append(el);
    await settle(fetchSpy, 2);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it("listen-for='' never fetches by itself", async () => {
    const fetchSpy = ok();
    const el = fixture<HTMLProviderFetchElement>(
      `<provider-fetch listen-for="" api-url="/api/a"></provider-fetch>`,
    );
    el.setAttribute("api-url", "/api/b");
    await settle();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("a canceled provider-fetch-submit sends nothing", async () => {
    const fetchSpy = ok();
    const host = document.createElement("div");
    host.addEventListener("provider-fetch-submit", (e) => e.preventDefault());
    host.innerHTML = `<provider-fetch api-url="/api/a"></provider-fetch>`;
    document.body.append(host);
    await settle();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  describe("validation", () => {
    // a blocked send emits nothing: the next valid one is the first request
    const mountRequired = (listenFor: string, formAttrs = "") => {
      const el = fixture<HTMLProviderFetchElement>(`<provider-fetch id="p" listen-for="${listenFor}">
        <form action="/api/todos/1" method="patch" ${formAttrs}><input name="title" required><button type="button" command="--fetch" commandfor="p">Save</button></form>
      </provider-fetch>`);
      const input = el.querySelector("input")!;
      const report = vi.spyOn(el.querySelector("form")!, "reportValidity");
      const submitted = vi.fn();
      el.addEventListener("provider-fetch-submit", submitted);
      const fire = (type: string) =>
        input.dispatchEvent(new Event(type, { bubbles: true }));
      return { el, input, report, submitted, fire };
    };

    it("an invalid form on change: no request, no provider-fetch-submit, the browser's messages; a valid one is sent", async () => {
      const fetchSpy = ok();
      const { el, input, report, submitted, fire } = mountRequired("change");
      fire("change");
      expect(report).toHaveBeenCalledOnce();
      expect(submitted).not.toHaveBeenCalled();
      expect(el.hasAttribute("is-loading")).toBe(false);
      input.value = "Milk";
      fire("change");
      await settle(fetchSpy);
      expect(fetchSpy).toHaveBeenCalledOnce();
      expect(call(fetchSpy).body).toEqual({ title: "Milk" });
    });

    it("a novalidate form is sent unchecked", async () => {
      const fetchSpy = ok();
      const { report, fire } = mountRequired("change", "novalidate");
      fire("change");
      await settle(fetchSpy);
      expect(call(fetchSpy).body).toEqual({ title: "" });
      expect(report).not.toHaveBeenCalled();
    });

    it("a command with an invalid form: the browser's messages, no request", async () => {
      const fetchSpy = ok();
      const { el, input, report } = mountRequired("");
      const button = el.querySelector("button")!;
      invokeCommand(el, "--fetch", button);
      await vi.waitFor(() => expect(report).toHaveBeenCalledOnce());
      input.value = "Eggs";
      invokeCommand(el, "--patch", button);
      await settle(fetchSpy);
      expect(fetchSpy).toHaveBeenCalledOnce();
      expect(call(fetchSpy).body).toEqual({ title: "Eggs" });
    });

    it("an input trigger skips an invalid form silently", async () => {
      const fetchSpy = ok();
      const { input, report, fire } = mountRequired("input");
      fire("input");
      input.value = "M";
      fire("input");
      await settle(fetchSpy);
      expect(fetchSpy).toHaveBeenCalledOnce();
      expect(call(fetchSpy).body).toEqual({ title: "M" });
      expect(report).not.toHaveBeenCalled();
    });

    it("its form's submit was checked by the browser: sent, not reported again", async () => {
      const fetchSpy = ok();
      const { el, report } = mountRequired("submit");
      submit(el.querySelector("form")!);
      await settle(fetchSpy);
      expect(report).not.toHaveBeenCalled();
    });

    it("a request without a form is unaffected", async () => {
      const fetchSpy = ok();
      const el = fixture<HTMLProviderFetchElement>(
        `<provider-fetch listen-for="" api-url="/api/todos"><div><form><input name="q" required></form></div></provider-fetch>`,
      );
      invokeCommand(el, "--fetch");
      await settle(fetchSpy);
      expect(call(fetchSpy).url).toBe("http://localhost:3000/api/todos");
    });
  });

  describe("file upload", () => {
    const photo = new File(["x"], "photo.png", { type: "image/png" });
    const mount = (formAttrs: string, buttons = "") => {
      const el = fixture<HTMLProviderFetchElement>(`<provider-fetch listen-for="submit">
        <form action="/api/photos" method="post" ${formAttrs}>
          <input name="title" value="Cat"><input type="file" name="photo">${buttons}
        </form>
      </provider-fetch>`);
      // happy-dom: `FormData` reads what `files` was set to
      (el.querySelector("[type=file]") as any).files = [photo];
      return el;
    };
    const sent = (spy: ReturnType<typeof ok>, i = 0) =>
      (spy.mock.calls[i] as [string, RequestInit])[1];

    it("a multipart form sends FormData with the File, no Content-Type", async () => {
      const fetchSpy = ok();
      const el = mount(`enctype="multipart/form-data"`);
      submit(el.querySelector("form")!);
      await settle(fetchSpy);
      const init = sent(fetchSpy);
      expect(init.body).toBeInstanceOf(FormData);
      expect((init.body as FormData).get("photo")).toBe(photo);
      expect((init.body as FormData).get("title")).toBe("Cat");
      expect(init.headers).toEqual({ Accept: "application/json" });
    });

    it("a submitter's formenctype switches the encoding per button", async () => {
      const fetchSpy = ok();
      const el = mount(
        "",
        `<button formenctype="multipart/form-data">Upload</button><button>Save</button>`,
      );
      const [upload, save] = el.querySelectorAll("button");
      submit(el.querySelector("form")!, upload);
      await settle(fetchSpy);
      submit(el.querySelector("form")!, save);
      await settle(fetchSpy, 2);
      expect(sent(fetchSpy, 0).body).toBeInstanceOf(FormData);
      // JSON forms are unchanged
      expect(sent(fetchSpy, 1).headers).toEqual(
        expect.objectContaining({ "Content-Type": "application/json" }),
      );
      expect(JSON.parse(sent(fetchSpy, 1).body as string)).toEqual(
        expect.objectContaining({ title: "Cat" }),
      );
    });

    it("a body a provider-fetch-submit listener swaps in beats the form's", async () => {
      const fetchSpy = ok();
      const el = mount(`enctype="multipart/form-data"`);
      el.addEventListener("provider-fetch-submit", (e) => {
        (e as CustomEvent).detail[1].body = "override";
      });
      submit(el.querySelector("form")!);
      await settle(fetchSpy);
      expect(sent(fetchSpy).body).toBe("override");
    });
  });
});
