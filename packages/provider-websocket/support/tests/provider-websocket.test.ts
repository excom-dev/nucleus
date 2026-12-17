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
} from "@excom/nucleus-test";
import "../../index";

/** Stand-in for `WebSocket` (happy-dom's is inert); the test drives it. */
class FakeWebSocket extends EventTarget {
  static instances: FakeWebSocket[] = [];
  readyState = 0;
  send = vi.fn();
  // like the browser, `close` arrives after the caller's turn
  close = vi.fn(() => {
    this.readyState = 3;
    queueMicrotask(() =>
      this.dispatchEvent(new CloseEvent("close", { code: 1005 })),
    );
  });
  constructor(
    public url: string,
    public protocols: string[],
  ) {
    super();
    FakeWebSocket.instances.push(this);
  }
  open() {
    this.readyState = 1;
    this.dispatchEvent(new Event("open"));
  }
  receive(data: unknown) {
    this.dispatchEvent(new MessageEvent("message", { data }));
  }
  fail() {
    this.readyState = 3;
    this.dispatchEvent(new Event("error"));
  }
  drop(code = 1006, reason = "gone") {
    this.readyState = 3;
    this.dispatchEvent(
      new CloseEvent("close", { code, reason, wasClean: false }),
    );
  }
}

const sockets = () => FakeWebSocket.instances;
const last = () => sockets().at(-1)!;

const mount = (attrs = "", children = "") =>
  fixture<HTMLProviderWebsocketElement>(
    `<provider-websocket ${attrs}>${children}</provider-websocket>`,
  );

const states = (el: Element) =>
  ["is-connecting", "is-open", "is-error"].filter((a) =>
    el.hasAttribute(a),
  );

/** Invoke a command from `source` and let its handler's microtask run. */
const command = async (
  el: Element,
  name: string,
  source: Element = document.createElement("button"),
) => {
  invokeCommand(el, name, source);
  await Promise.resolve();
};

const flushMicrotasks = () => new Promise<void>((r) => queueMicrotask(r));

describe("provider-websocket", () => {
  beforeEach(() => {
    FakeWebSocket.instances = [];
    vi.stubGlobal("WebSocket", FakeWebSocket);
  });

  afterEach(() => {
    document.body.innerHTML = "";
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("does nothing without socket-url", () => {
    const el = mount();
    expect(sockets()).toHaveLength(0);
    expect(states(el)).toEqual([]);
  });

  it("connects at mount with the subprotocols and fires open", () => {
    const el = mount(`socket-url="wss://x.test/chat" socket-protocols="v1 v2"`);
    expect(last().url).toBe("wss://x.test/chat");
    expect(last().protocols).toEqual(["v1", "v2"]);
    expect(states(el)).toEqual(["is-connecting"]);

    const onOpen = vi.fn();
    el.addEventListener("provider-websocket-open", onOpen);
    last().open();
    expect(states(el)).toEqual(["is-open"]);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("publishes messages parsed as JSON; other text stays a string, binary frames as they are", () => {
    const el = mount(`socket-url="wss://x.test"`);
    const onMessage = vi.fn();
    const onError = vi.fn();
    el.addEventListener("provider-websocket-message", onMessage);
    el.addEventListener("provider-websocket-error", onError);
    last().open();
    last().receive(`{"n":1}`);
    expect(el.provision).toEqual({ type: "message", data: { n: 1 } });
    expect(onMessage.mock.calls[0][0].detail).toEqual(el.provision);

    const frame = new ArrayBuffer(2);
    last().receive(frame);
    expect(el.provision!.data).toBe(frame);

    last().receive("nope");
    expect(el.provision!.data).toBe("nope");
    expect(states(el)).toEqual(["is-open"]);
    expect(onError).not.toHaveBeenCalled();
  });

  it("reports errors with the readyState; the next open clears is-error", () => {
    const el = mount(`socket-url="wss://x.test"`);
    const onError = vi.fn();
    el.addEventListener("provider-websocket-error", onError);
    last().fail();
    expect(states(el)).toEqual(["is-error"]);
    expect(onError.mock.calls[0][0].detail).toEqual({ readyState: 3 });

    last().open();
    expect(states(el)).toEqual(["is-open"]);
  });

  it("tells open, closed and removed apart with is-open and is-mounted", async () => {
    const el = mount(`socket-url="wss://x.test"`);
    last().open();
    expect(el.hasAttribute("is-mounted")).toBe(true);
    expect(states(el)).toEqual(["is-open"]);

    await command(el, "--close");
    await flushMicrotasks();
    expect(el.hasAttribute("is-mounted")).toBe(true);
    expect(states(el)).toEqual([]);
    expect(el.hasAttribute("is-closed")).toBe(false);

    el.remove();
    await flushMicrotasks();
    await new Promise((r) => setTimeout(r));
    expect(el.hasAttribute("is-mounted")).toBe(false);
  });

  it("reports a drop with its close detail and does not reconnect by default", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const el = mount(`socket-url="wss://x.test"`);
    const onClose = vi.fn();
    el.addEventListener("provider-websocket-close", onClose);
    last().open();
    last().drop(1006, "gone");
    expect(states(el)).toEqual([]);
    expect(onClose.mock.calls[0][0].detail).toEqual({
      code: 1006,
      reason: "gone",
      wasClean: false,
    });
    expect(last()).toContainListeners({
      open: 0,
      message: 0,
      error: 0,
      close: 0,
    });
    vi.advanceTimersByTime(60_000);
    expect(sockets()).toHaveLength(1);
  });

  it("reconnects after a drop with reconnect-delay-ms (fixed delay)", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const el = mount(`socket-url="wss://x.test" reconnect-delay-ms="1000"`);
    last().open();
    last().drop();
    vi.advanceTimersByTime(999);
    expect(sockets()).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(sockets()).toHaveLength(2);
    expect(states(el)).toEqual(["is-connecting"]);

    last().drop(); // never opened: same delay again
    vi.advanceTimersByTime(1000);
    expect(sockets()).toHaveLength(3);
    last().open();
    last().receive("back");
    expect(el.provision!.data).toBe("back");
  });

  it("--close fires no close event, does not reconnect and cancels a pending reconnect", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const el = mount(`socket-url="wss://x.test" reconnect-delay-ms="1000"`);
    const onClose = vi.fn();
    el.addEventListener("provider-websocket-close", onClose);
    last().open();

    await command(el, "--close");
    await flushMicrotasks(); // the fake's own close event
    expect(last().close).toHaveBeenCalledTimes(1);
    expect(states(el)).toEqual([]);
    expect(onClose).not.toHaveBeenCalled();
    vi.advanceTimersByTime(5000);
    expect(sockets()).toHaveLength(1);

    await command(el, "--connect");
    last().drop(); // reconnect pending
    await command(el, "--close");
    vi.advanceTimersByTime(5000);
    expect(sockets()).toHaveLength(2);
  });

  it("removing reconnect-delay-ms cancels a pending reconnect", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const el = mount(`socket-url="wss://x.test" reconnect-delay-ms="1000"`);
    last().drop();
    el.removeAttribute("reconnect-delay-ms");
    vi.advanceTimersByTime(5000);
    expect(sockets()).toHaveLength(1);
    expect(states(el)).toEqual([]);
  });

  it("does not connect while removed; reconnects on re-add", async () => {
    const el = mount(`socket-url="wss://x.test/a"`);
    const parent = el.parentElement!;
    el.remove();
    await flushMicrotasks();
    el.setAttribute("socket-url", "wss://x.test/b");
    el.setAttribute("socket-protocols", "v2");
    expect(sockets()).toHaveLength(1);

    parent.append(el);
    expect(sockets()).toHaveLength(2);
    expect(last().url).toBe("wss://x.test/b");
  });

  it("--connect is a no-op while connecting / open", async () => {
    const el = mount(`socket-url="wss://x.test"`);
    await command(el, "--connect");
    last().open();
    await command(el, "--connect");
    expect(sockets()).toHaveLength(1);
    expect(states(el)).toEqual(["is-open"]);
  });

  it("reconnects on a url / protocols change and cancels a pending reconnect", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const el = mount(`socket-url="wss://x.test/a" reconnect-delay-ms="1000"`);
    const first = last();
    first.open();
    first.receive("kept");

    el.setAttribute("socket-url", "wss://x.test/b");
    expect(first.close).toHaveBeenCalledTimes(1);
    expect(first).toContainListeners({
      open: 0,
      message: 0,
      error: 0,
      close: 0,
    });
    expect(last().url).toBe("wss://x.test/b");
    expect(el.provision!.data).toBe("kept");
    await flushMicrotasks(); // the old socket's close is not a drop
    vi.advanceTimersByTime(5000);
    expect(sockets()).toHaveLength(2);

    el.setAttribute("socket-protocols", "v2");
    expect(sockets()).toHaveLength(3);
    expect(last().protocols).toEqual(["v2"]);

    last().drop(); // reconnect pending
    el.setAttribute("socket-url", "wss://x.test/c");
    vi.advanceTimersByTime(5000);
    expect(sockets()).toHaveLength(4);

    el.removeAttribute("socket-url");
    expect(last().close).toHaveBeenCalledTimes(1);
    expect(states(el)).toEqual([]);
  });

  describe("sending", () => {
    it("sends a submitted form as JSON and prevents the native submit", () => {
      const el = mount(
        `socket-url="wss://x.test" listen-for="submit"`,
        `<form><input name="text" value="hi"><input name="n" type="number" value="2"></form>`,
      );
      last().open();
      const submit = new SubmitEvent("submit", { bubbles: true, cancelable: true });
      el.querySelector("form")!.dispatchEvent(submit);
      expect(submit.defaultPrevented).toBe(true);
      expect(last().send).toHaveBeenCalledWith(`{"text":"hi","n":2}`);
    });

    it("no listen-for (lifecycle:connected): connect sends nothing, a submit is not heard", () => {
      const el = mount(
        `socket-url="wss://x.test"`,
        `<form><input name="password" value="secret"></form>`,
      );
      last().open();
      const submit = new SubmitEvent("submit", { bubbles: true, cancelable: true });
      el.querySelector("form")!.dispatchEvent(submit);
      expect(submit.defaultPrevented).toBe(false);
      expect(last().send).not.toHaveBeenCalled();
    });

    it("ignores the form's action / method", () => {
      const el = mount(
        `socket-url="wss://x.test" listen-for="submit"`,
        `<form action="/x" method="post"><input name="a" value="1"></form>`,
      );
      last().open();
      el.querySelector("form")!.requestSubmit();
      expect(last().send).toHaveBeenCalledWith(`{"a":"1"}`);
    });

    it("--send sends its form: the one the invoker is in, else the first", async () => {
      const el = mount(
        `id="ws" socket-url="wss://x.test" listen-for=""`,
        `<form><input name="b" value="2"></form><form><input name="a" value="1"><button type="button" command="--send" commandfor="ws">Send</button></form>`,
      );
      last().open();
      await command(el, "--send", el.querySelector("button")!);
      expect(last().send).toHaveBeenLastCalledWith(`{"a":"1"}`);
      await command(el, "--send");
      expect(last().send).toHaveBeenLastCalledWith(`{"b":"2"}`);
    });

    it("form-ref replaces the direct-child form", async () => {
      const el = mount(
        `id="ws" socket-url="wss://x.test" listen-for="" form-ref="#outside"`,
        `<form><input name="a" value="1"><button type="button" command="--send" commandfor="ws">Send</button></form>`,
      );
      fixture(`<form id="outside"><input name="b" value="2"></form>`);
      last().open();
      await command(el, "--send", el.querySelector("button")!);
      expect(last().send).toHaveBeenLastCalledWith(`{"b":"2"}`);
    });

    it("a missing form-ref form: no send, error on a send, none on connect", async () => {
      const log = vi.spyOn(KitLogger, "error").mockImplementation(() => {});
      const el = mount(`socket-url="wss://x.test" form-ref="#nope"`);
      expect(log).not.toHaveBeenCalled();
      last().open();
      const onError = vi.fn();
      el.addEventListener("provider-websocket-error", onError);
      await command(el, "--send");
      expect(last().send).not.toHaveBeenCalled();
      expect(log).toHaveBeenCalledOnce();
      expect(onError.mock.calls[0][0].detail.message).toContain("matches no <form>");
      expect(states(el)).toContain("is-error");
    });

    it("listen-for=\"change\" sends on every change", () => {
      const el = mount(
        `socket-url="wss://x.test" listen-for="change"`,
        `<form><input name="cursor" value="3"></form>`,
      );
      last().open();
      el.querySelector("input")!.dispatchEvent(new Event("change", { bubbles: true }));
      expect(last().send).toHaveBeenCalledWith(`{"cursor":"3"}`);
    });

    it("a send while not open warns, sets is-error and fires error; without a form it only warns", async () => {
      const warn = vi.spyOn(KitLogger, "warn").mockImplementation(() => {});
      const el = mount(`socket-url="wss://x.test" listen-for="submit"`, `<form><input name="a"></form>`);
      const onError = vi.fn();
      el.addEventListener("provider-websocket-error", onError);
      el.querySelector("form")!.requestSubmit();
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0].join(" ")).toMatch(/not open/);
      expect(states(el)).toEqual(["is-connecting", "is-error"]);
      expect(onError.mock.calls[0][0].detail).toEqual({ readyState: 0 });

      last().open();
      const bare = mount(`socket-url="wss://x.test" listen-for=""`);
      await command(bare, "--send"); // no form of its own
      expect(warn).toHaveBeenCalledTimes(2);
      expect(warn.mock.calls[1].join(" ")).toMatch(/no form/);
      expect(onError).toHaveBeenCalledTimes(1);
      expect(last().send).not.toHaveBeenCalled();
    });

    it("no longer reads data-message / send-ref", async () => {
      vi.spyOn(KitLogger, "warn").mockImplementation(() => {});
      const el = mount(`socket-url="wss://x.test" send-ref="#draft"`, `<input id="draft" value="typed">`);
      last().open();
      const source = document.createElement("button");
      source.dataset.message = "ping";
      await command(el, "--send", source);
      expect(last().send).not.toHaveBeenCalled();
    });
  });

  describe("validation", () => {
    const mountRequired = (listenFor: string, formAttrs = "") => {
      const el = mount(
        `id="ws" socket-url="wss://x.test" listen-for="${listenFor}"`,
        `<form ${formAttrs}><input name="text" required><button type="button" command="--send" commandfor="ws">Send</button></form>`,
      );
      last().open();
      const input = el.querySelector("input")!;
      const report = vi.spyOn(el.querySelector("form")!, "reportValidity");
      const fire = (type: string) =>
        input.dispatchEvent(new Event(type, { bubbles: true }));
      return { el, input, report, fire };
    };

    it("an invalid form on change sends nothing and shows the browser's messages; a valid one sends", () => {
      const { el, input, report, fire } = mountRequired("change");
      fire("change");
      expect(last().send).not.toHaveBeenCalled();
      expect(states(el)).toEqual(["is-open"]);
      expect(report).toHaveBeenCalledOnce();
      input.value = "hi";
      fire("change");
      expect(last().send).toHaveBeenCalledWith(`{"text":"hi"}`);
    });

    it("a novalidate form sends unchecked", () => {
      const { report, fire } = mountRequired("change", "novalidate");
      fire("change");
      expect(last().send).toHaveBeenCalledWith(`{"text":""}`);
      expect(report).not.toHaveBeenCalled();
    });

    it("--send with an invalid form: the browser's messages, nothing sent", async () => {
      const { el, report } = mountRequired("");
      await command(el, "--send", el.querySelector("button")!);
      expect(report).toHaveBeenCalledOnce();
      expect(last().send).not.toHaveBeenCalled();
    });

    it("an input trigger skips an invalid form silently", () => {
      const { report, fire } = mountRequired("input");
      fire("input");
      expect(last().send).not.toHaveBeenCalled();
      expect(report).not.toHaveBeenCalled();
    });
  });

  describe("ignore-messages", () => {
    it("never sets provision nor fires message; states still follow the socket", () => {
      const el = mount(`socket-url="wss://x.test" ignore-messages`);
      const onMessage = vi.fn();
      el.addEventListener("provider-websocket-message", onMessage);
      last().open();
      last().receive("hello");
      expect(el.provision).toBe(null);
      expect(onMessage).not.toHaveBeenCalled();
      expect(states(el)).toEqual(["is-open"]);

      el.ignoreMessages = false;
      last().receive("now");
      expect(el.provision!.data).toBe("now");
    });
  });

  describe("shared socket", () => {
    const pair = (a = "", b = "", url = "wss://x.test/room") => {
      const host = fixture<HTMLElement>(`<section>
        <provider-websocket id="a" socket-url="${url}" ${a}></provider-websocket>
        <provider-websocket id="b" socket-url="${url}" ${b}></provider-websocket>
      </section>`);
      return [...host.querySelectorAll("provider-websocket")] as HTMLProviderWebsocketElement[];
    };

    it("instances on one URL + protocols share one socket and mirror it", () => {
      const [a, b] = pair();
      expect(sockets()).toHaveLength(1);
      expect(states(a)).toEqual(["is-connecting"]);
      expect(states(b)).toEqual(["is-connecting"]);
      const opened = vi.fn();
      b.addEventListener("provider-websocket-open", opened);
      last().open();
      expect(states(a)).toEqual(["is-open"]);
      expect(states(b)).toEqual(["is-open"]);
      expect(opened).toHaveBeenCalledTimes(1);

      last().receive(`{"n":1}`);
      expect(a.provision!.data).toEqual({ n: 1 });
      expect(b.provision!.data).toEqual({ n: 1 });
      expect(last()).toContainListeners({ open: 1, message: 1, error: 1, close: 1 });
    });

    it("a different URL / protocols is another socket", () => {
      mount(`socket-url="wss://x.test/room"`);
      mount(`socket-url="wss://x.test/room" socket-protocols="v2"`);
      mount(`socket-url="wss://x.test/other"`);
      expect(sockets()).toHaveLength(3);
    });

    it("a late joiner mirrors the open socket at once", () => {
      mount(`socket-url="wss://x.test/room"`);
      last().open();
      const late = mount(`socket-url="wss://x.test/room"`);
      expect(sockets()).toHaveLength(1);
      expect(states(late)).toEqual(["is-open"]);
    });

    it("the socket closes when the last instance leaves", async () => {
      const [a, b] = pair();
      const socket = last();
      a.remove();
      await flushMicrotasks();
      expect(socket.close).not.toHaveBeenCalled();
      socket.open();
      expect(states(b)).toEqual(["is-open"]);
      expect(states(a)).toEqual([]);
      b.remove();
      await flushMicrotasks();
      expect(socket.close).toHaveBeenCalledTimes(1);
      expect(socket).toContainListeners({ open: 0, message: 0, error: 0, close: 0 });
    });

    it("--close leaves for this instance only; --connect rejoins", async () => {
      const [a, b] = pair();
      const socket = last();
      socket.open();
      const closed = vi.fn();
      a.addEventListener("provider-websocket-close", closed);
      await command(a, "--close");
      expect(socket.close).not.toHaveBeenCalled();
      expect(states(a)).toEqual([]);
      expect(states(b)).toEqual(["is-open"]);
      socket.receive("only b");
      expect(a.provision).toBe(null);
      expect(b.provision!.data).toBe("only b");
      expect(closed).not.toHaveBeenCalled();

      await command(a, "--connect");
      expect(sockets()).toHaveLength(1);
      expect(states(a)).toEqual(["is-open"]);
    });

    it("a URL change moves one instance; the other keeps the socket", () => {
      const [a, b] = pair();
      const socket = last();
      a.setAttribute("socket-url", "wss://x.test/other");
      expect(socket.close).not.toHaveBeenCalled();
      expect(sockets()).toHaveLength(2);
      socket.receive("room");
      expect(a.provision).toBe(null);
      expect(b.provision!.data).toBe("room");
    });

    it("sends through the shared socket from a send-only instance", () => {
      const [sender, feed] = pair(`ignore-messages listen-for="submit"`);
      sender.innerHTML = `<form><input name="text" value="hi"></form>`;
      last().open();
      sender.querySelector("form")!.requestSubmit();
      expect(last().send).toHaveBeenCalledWith(`{"text":"hi"}`);
      last().receive(`{"text":"hi"}`);
      expect(sender.provision).toBe(null);
      expect(feed.provision!.data).toEqual({ text: "hi" });
    });

    it("the pool reconnects once with the first instance's delay; a different one warns once", () => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      const warn = vi.spyOn(KitLogger, "warn").mockImplementation(() => {});
      const [a, b] = pair(`reconnect-delay-ms="1000"`, `reconnect-delay-ms="5000"`);
      mount(`socket-url="wss://x.test/room" reconnect-delay-ms="9000"`);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0].join(" ")).toMatch(/5000 ignored.*uses 1000/);

      const onClose = vi.fn();
      a.addEventListener("provider-websocket-close", onClose);
      b.addEventListener("provider-websocket-close", onClose);
      last().open();
      last().drop(1006, "gone");
      expect(states(a)).toEqual([]);
      expect(states(b)).toEqual([]);
      expect(onClose).toHaveBeenCalledTimes(2);

      vi.advanceTimersByTime(1000);
      expect(sockets()).toHaveLength(2);
      expect(states(a)).toEqual(["is-connecting"]);
      expect(states(b)).toEqual(["is-connecting"]);
      last().open();
      expect(states(b)).toEqual(["is-open"]);
    });

    it("a pending reconnect is cancelled when the last instance with a delay leaves", async () => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      const [a, b] = pair(`reconnect-delay-ms="1000"`);
      last().drop();
      a.remove();
      await flushMicrotasks();
      vi.advanceTimersByTime(5000);
      expect(sockets()).toHaveLength(1);
      expect(states(b)).toEqual([]);
    });

    it("the pool forgets a socket once everyone left", async () => {
      const first = mount(`socket-url="wss://x.test/room"`);
      last().fail(); // the shared entry remembers the error
      first.remove();
      await flushMicrotasks();
      const fresh = mount(`socket-url="wss://x.test/room"`);
      expect(sockets()).toHaveLength(2);
      expect(states(fresh)).toEqual(["is-connecting"]);
    });

    it("the delay falls to the next instance that has one when the first drops its own", () => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      vi.spyOn(KitLogger, "warn").mockImplementation(() => {});
      const [a] = pair(`reconnect-delay-ms="1000"`, `reconnect-delay-ms="3000"`);
      a.removeAttribute("reconnect-delay-ms");
      last().drop();
      vi.advanceTimersByTime(2999);
      expect(sockets()).toHaveLength(1);
      vi.advanceTimersByTime(1);
      expect(sockets()).toHaveLength(2);
    });
  });

  it("keeps the socket on a move, closes it (and a pending reconnect) on removal, reopens on reinsertion", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const el = mount(`socket-url="wss://x.test" reconnect-delay-ms="1000"`);
    const first = last();
    const other = document.createElement("section");
    document.body.append(other);

    other.append(el); // move
    await flushMicrotasks();
    expect(first.close).not.toHaveBeenCalled();
    expect(first).toContainListeners({
      open: 1,
      message: 1,
      error: 1,
      close: 1,
    });
    first.receive("after move");
    expect(el.provision!.data).toBe("after move");

    el.remove();
    await flushMicrotasks();
    expect(first.close).toHaveBeenCalledTimes(1);
    expect(first).toContainListeners({
      open: 0,
      message: 0,
      error: 0,
      close: 0,
    });

    other.append(el);
    expect(sockets()).toHaveLength(2);
    last().open();
    last().receive("reopened");
    expect(states(el)).toEqual(["is-open"]);
    expect(el.provision!.data).toBe("reopened");
    expect(first).toContainListeners({ open: 0, message: 0 });
    last().drop(); // reconnect pending
    el.remove();
    await flushMicrotasks();
    vi.advanceTimersByTime(5000);
    expect(sockets()).toHaveLength(2);
  });

  it("logs once and sets is-error without WebSocket", () => {
    vi.stubGlobal("WebSocket", undefined);
    const log = vi.spyOn(KitLogger, "error").mockImplementation(() => {});
    const el = mount(`socket-url="wss://x.test"`);
    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0][0]).toBe("provider-websocket");
    expect(states(el)).toEqual(["is-error"]);
  });
});
