import { KitLogger } from "@excom/kit-logger";
import { invokeCommand } from "@excom/neutron";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  fixture,
  it,
  vi,
  wait,
} from "@excom/nucleus-test";
import "../../index";
import { FakeEventSource } from "./fake-event-source";

const sources = () => FakeEventSource.instances;
const last = () => sources().at(-1)!;

const mount = (attrs = "") =>
  fixture<HTMLProviderSseElement>(
    `<provider-sse ${attrs}></provider-sse>`,
  );

const states = (el: Element) =>
  ["is-connecting", "is-open", "is-error"].filter((a) =>
    el.hasAttribute(a),
  );

/** Invoke a command and let its handler's microtask run. */
const command = async (el: Element, name: string) => {
  invokeCommand(el, name, document.createElement("button"));
  await Promise.resolve();
};

const flushDisconnect = () => new Promise<void>((r) => queueMicrotask(r));

describe("provider-sse", () => {
  beforeEach(() => {
    FakeEventSource.instances = [];
    vi.stubGlobal("EventSource", FakeEventSource);
  });

  afterEach(() => {
    document.body.innerHTML = "";
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("does nothing without source-url", () => {
    const el = mount();
    expect(sources()).toHaveLength(0);
    expect(states(el)).toEqual([]);
    expect(el.provision).toBe(null);
  });

  it("opens at mount, mirrors readyState and fires open", () => {
    const el = mount(`source-url="/stream" with-credentials`);
    expect(sources()).toHaveLength(1);
    expect(last().url).toBe("/stream");
    expect(last().init).toEqual({ withCredentials: true });
    expect(states(el)).toEqual(["is-connecting"]);

    const onOpen = vi.fn();
    el.addEventListener("provider-sse-open", onOpen);
    last().open();
    expect(states(el)).toEqual(["is-open"]);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("publishes each message as provision and fires message", () => {
    const el = mount(`source-url="/stream"`);
    const onMessage = vi.fn();
    el.addEventListener("provider-sse-message", onMessage);
    last().open();
    last().send("hello", "message", "7");

    const provision = { type: "message", data: "hello", lastEventId: "7" };
    expect(el.provision).toEqual(provision);
    expect(onMessage.mock.calls[0][0].detail).toEqual(provision);
  });

  it("parses JSON by default; text that is not JSON stays a string, no error", () => {
    const el = mount(`source-url="/stream"`);
    const onError = vi.fn();
    el.addEventListener("provider-sse-error", onError);
    last().open();
    last().send(`{"price":3}`);
    expect(el.provision!.data).toEqual({ price: 3 });

    last().send("not json");
    expect(el.provision!.data).toBe("not json");
    expect(states(el)).toEqual(["is-open"]);
    expect(onError).not.toHaveBeenCalled();
  });

  it("reports connection errors with the readyState", () => {
    const el = mount(`source-url="/stream"`);
    const onError = vi.fn();
    el.addEventListener("provider-sse-error", onError);
    last().open();

    last().fail(0); // browser retrying
    expect(states(el)).toEqual(["is-connecting", "is-error"]);
    expect(onError.mock.calls[0][0].detail).toEqual({ readyState: 0 });

    last().fail(2); // gave up
    expect(states(el)).toEqual(["is-error"]);
    expect(onError.mock.calls[1][0].detail).toEqual({ readyState: 2 });
  });

  it("listens to the event-names only and rebinds them on the live source", () => {
    const el = mount(`source-url="/stream" event-names="created shipped"`);
    last().send("a", "message");
    expect(el.provision).toBe(null);
    last().send("b", "created");
    expect(el.provision!.type).toBe("created");

    el.setAttribute("event-names", "cancelled");
    expect(sources()).toHaveLength(1);
    last().send("c", "shipped");
    expect(el.provision!.data).toBe("b");
    last().send("d", "cancelled");
    expect(el.provision).toEqual({
      type: "cancelled",
      data: "d",
      lastEventId: "",
    });
    expect(last()).toContainListeners({
      created: 0,
      shipped: 0,
      cancelled: 1,
      message: 0,
    });

    // back to the default
    el.removeAttribute("event-names");
    expect(last()).toContainListeners({
      cancelled: 0,
      message: 1,
      open: 1,
      error: 1,
    });
  });

  it("reopens on a source-url / with-credentials change, keeping provision", () => {
    const el = mount(`source-url="/a"`);
    const first = last();
    first.send("kept");

    el.setAttribute("source-url", "/b");
    expect(first.close).toHaveBeenCalledTimes(1);
    expect(first).toContainListeners({ open: 0, error: 0, message: 0 });
    expect(last().url).toBe("/b");
    expect(last()).toContainListeners({ open: 1, error: 1, message: 1 });
    expect(el.provision!.data).toBe("kept");

    // the old source can no longer write
    first.send("stale");
    expect(el.provision!.data).toBe("kept");

    el.withCredentials = true;
    expect(sources()).toHaveLength(3);
    expect(last().init).toEqual({ withCredentials: true });
  });

  it("closes when source-url is removed", () => {
    const el = mount(`source-url="/a"`);
    last().open();
    el.removeAttribute("source-url");
    expect(last().close).toHaveBeenCalledTimes(1);
    expect(states(el)).toEqual([]);
  });

  it("does not open while removed; reopens on re-add", async () => {
    const el = mount(`source-url="/a"`);
    const parent = el.parentElement!;
    el.remove();
    await flushDisconnect();
    el.setAttribute("source-url", "/b");
    el.withCredentials = true;
    expect(sources()).toHaveLength(1);

    parent.append(el);
    expect(sources()).toHaveLength(2);
    expect(last().url).toBe("/b");
  });

  it("tells open, closed and removed apart with is-open and is-mounted", async () => {
    const el = mount(`source-url="/a"`);
    last().open();
    expect(el.hasAttribute("is-mounted")).toBe(true);
    expect(states(el)).toEqual(["is-open"]);

    await command(el, "--close");
    expect(el.hasAttribute("is-mounted")).toBe(true);
    expect(states(el)).toEqual([]);
    expect(el.hasAttribute("is-closed")).toBe(false);

    el.remove();
    await flushDisconnect();
    expect(el.hasAttribute("is-mounted")).toBe(false);
  });

  it("--close closes; --connect reopens, and is a no-op while connecting / open", async () => {
    const el = mount(`source-url="/a"`);
    await command(el, "--connect");
    expect(sources()).toHaveLength(1);
    last().open();
    await command(el, "--connect");
    expect(sources()).toHaveLength(1);

    await command(el, "--close");
    expect(last().close).toHaveBeenCalledTimes(1);
    expect(states(el)).toEqual([]);

    await command(el, "--connect");
    expect(sources()).toHaveLength(2);
    expect(states(el)).toEqual(["is-connecting"]);
  });

  it("keeps the stream on a move, closes it on a real removal and reopens on reinsertion", async () => {
    const el = mount(`source-url="/a"`);
    const first = last();
    const other = document.createElement("section");
    document.body.append(other);

    other.append(el); // move
    await flushDisconnect();
    expect(first.close).not.toHaveBeenCalled();
    expect(first).toContainListeners({ open: 1, error: 1, message: 1 });
    first.send("after move");
    expect(el.provision!.data).toBe("after move");

    el.remove();
    await flushDisconnect();
    expect(first.close).toHaveBeenCalledTimes(1);
    expect(first).toContainListeners({ open: 0, error: 0, message: 0 });
    expect(states(el)).toEqual([]);

    other.append(el);
    expect(sources()).toHaveLength(2);
    last().send("reopened");
    expect(el.provision!.data).toBe("reopened");
  });

  describe("forms", () => {
    const ORIGIN = "http://localhost:3000";
    const filter = (attrs: string) =>
      fixture<HTMLProviderSseElement>(`<provider-sse ${attrs}>
        <form>
          <select name="symbol"><option>ACME</option><option>GLOBEX</option></select>
          <input name="depth" type="number" value="2">
        </form>
      </provider-sse>`);

    it("opens without its form, reopens on change with the fields as query params", () => {
      const el = filter(
        `source-url="/prices?live=1" listen-for="change lifecycle:connected"`,
      );
      const first = last();
      expect(first.url).toBe("/prices?live=1");
      first.send("kept");

      const select = el.querySelector("select")!;
      select.value = "GLOBEX";
      select.dispatchEvent(new Event("change", { bubbles: true }));

      expect(first.close).toHaveBeenCalledTimes(1);
      expect(last().url).toBe(`${ORIGIN}/prices?live=1&symbol=GLOBEX&depth=2`);
      expect(el.provision!.data).toBe("kept");
    });

    it("connecting never sends a form: opens source-url without the direct-child form", () => {
      filter(`source-url="/prices"`);
      expect(last().url).toBe("/prices");
    });

    it("a deeper form is not its form: opens without its fields", () => {
      fixture(`<provider-sse source-url="/prices"><div><form><input name="q" value="x"></form></div></provider-sse>`);
      expect(last().url).toBe("/prices");
    });

    it("form-ref matching no form: connect opens; an event opens nothing, is-error, provider-sse-error", () => {
      const log = vi.spyOn(KitLogger, "error").mockImplementation(() => {});
      const onError = vi.fn();
      document.addEventListener("provider-sse-error", onError);
      const el = mount(`source-url="/a" form-ref="#nope" listen-for="lifecycle:connected click"`);
      expect(sources()).toHaveLength(1);
      expect(log).not.toHaveBeenCalled();
      el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      document.removeEventListener("provider-sse-error", onError);
      expect(sources()).toHaveLength(1);
      expect(states(el)).toContain("is-error");
      expect(onError.mock.calls[0][0].detail.message).toContain("matches no <form>");
      expect(log).toHaveBeenCalledOnce();
    });

    it("a form's action beats source-url, a submitter's formaction beats both; method is ignored", () => {
      const el = fixture<HTMLProviderSseElement>(`<provider-sse source-url="/a" listen-for="submit">
        <form action="/b" method="post">
          <input name="q" value="x">
          <button>Go</button>
          <button formaction="/c">Other</button>
        </form>
      </provider-sse>`);
      expect(sources()).toHaveLength(0);
      const [go, other] = el.querySelectorAll("button");
      const submit = new SubmitEvent("submit", {
        bubbles: true,
        cancelable: true,
        submitter: go,
      });
      el.querySelector("form")!.dispatchEvent(submit);
      expect(submit.defaultPrevented).toBe(true);
      expect(last().url).toBe(`${ORIGIN}/b?q=x`);

      el.querySelector("form")!.requestSubmit(other);
      expect(last().url).toBe(`${ORIGIN}/c?q=x`);
      expect(sources()).toHaveLength(2);
    });

    it("--connect from a button inside a form sends that form", async () => {
      const el = fixture<HTMLProviderSseElement>(`<provider-sse id="feed" source-url="/feed" listen-for="">
        <form><input name="room" value="7"><button type="button" command="--connect" commandfor="feed">Join</button></form>
      </provider-sse>`);
      expect(sources()).toHaveLength(0);
      invokeCommand(el, "--connect", el.querySelector("button")!);
      await wait();
      expect(last().url).toBe(`${ORIGIN}/feed?room=7`);
    });

    it("an empty listen-for opens nothing until --connect", async () => {
      const el = mount(`source-url="/a" listen-for=""`);
      expect(sources()).toHaveLength(0);
      el.setAttribute("source-url", "/b");
      expect(sources()).toHaveLength(0);
      await command(el, "--connect");
      expect(last().url).toBe("/b");
    });

    it("does nothing without any URL", () => {
      const el = fixture<HTMLProviderSseElement>(
        `<provider-sse listen-for="submit"><form><input name="q"></form></provider-sse>`,
      );
      el.querySelector("form")!.requestSubmit();
      expect(sources()).toHaveLength(0);
      expect(states(el)).toEqual([]);
    });
  });

  describe("validation", () => {
    const ORIGIN = "http://localhost:3000";
    const mountRequired = (listenFor: string, formAttrs = "") => {
      const el = fixture<HTMLProviderSseElement>(`<provider-sse id="feed" source-url="/feed" listen-for="${listenFor}">
        <form ${formAttrs}><input name="room" required><button type="button" command="--connect" commandfor="feed">Join</button></form>
      </provider-sse>`);
      const input = el.querySelector("input")!;
      const report = vi.spyOn(el.querySelector("form")!, "reportValidity");
      const fire = (type: string) =>
        input.dispatchEvent(new Event(type, { bubbles: true }));
      return { el, input, report, fire };
    };

    it("an invalid form on change opens nothing and shows the browser's messages; a valid one opens", () => {
      const { el, input, report, fire } = mountRequired("change");
      fire("change");
      expect(sources()).toHaveLength(0);
      expect(states(el)).toEqual([]);
      expect(report).toHaveBeenCalledOnce();
      input.value = "7";
      fire("change");
      expect(last().url).toBe(`${ORIGIN}/feed?room=7`);
    });

    it("a novalidate form opens unchecked", () => {
      const { report, fire } = mountRequired("change", "novalidate");
      fire("change");
      expect(last().url).toBe(`${ORIGIN}/feed?room=`);
      expect(report).not.toHaveBeenCalled();
    });

    it("--connect with an invalid form: the browser's messages, nothing opened", async () => {
      const { el, report } = mountRequired("");
      invokeCommand(el, "--connect", el.querySelector("button")!);
      await wait();
      expect(report).toHaveBeenCalledOnce();
      expect(sources()).toHaveLength(0);
    });

    it("an input trigger skips an invalid form silently", () => {
      const { report, fire } = mountRequired("input");
      fire("input");
      expect(sources()).toHaveLength(0);
      expect(report).not.toHaveBeenCalled();
    });
  });

  it("logs once and sets is-error without EventSource", () => {
    vi.stubGlobal("EventSource", undefined);
    const log = vi.spyOn(KitLogger, "error").mockImplementation(() => {});
    const el = mount(`source-url="/a"`);
    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0][0]).toBe("provider-sse");
    expect(states(el)).toEqual(["is-error"]);
  });
});
