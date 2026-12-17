import {
  PROVIDABLE_TAKEN,
  ProvidableAction,
  ProvidableElement,
  parseMessage,
} from "../../index";
import { KitLogger } from "@excom/kit-logger";
import { invokeCommand, Neutron } from "@excom/neutron";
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

type Act = ProvidableAction & { by: string };
const acts: Act[] = [];

// declares no `listen-for` default: the base's applies
const TAG = "providable-test";
const TestProvider = Neutron.compose([
  ProvidableElement,
  Neutron({
    tag: TAG,
    // `_formMissing`'s default sets it: every provider declares it
    props: { testAddress: String, isError: Boolean },
  }),
])
  .defineMethods({
    _act: (el, action: ProvidableAction) => {
      acts.push({ ...action, by: el.id });
    },
  })
  .onEffect(["testAddress"], (_, previous) => ({ _addressChanged: [previous] }))
  .onCommand(["--get", "--put"], (_, e) => ({
    _runCommand: [e, e.command.slice(2)],
  }))
  .onCommand("--run", (_, e) => ({ _runCommand: [e, null] }));
if (!customElements.get(TAG)) TestProvider.define();

type El = HTMLElement & {
  listenFor: string[] | null;
  formRef: string | null;
  testAddress?: string;
  isError?: boolean;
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

const by = () => acts.map((a) => a.by);
const S = `listen-for="submit"`;

describe("ProvidableElement", () => {
  beforeEach(() => {
    acts.length = 0;
  });
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  describe("default listen-for", () => {
    it("is lifecycle:connected: acts once on connect, hears no submit", () => {
      const el = fixture<El>(`<${TAG}><form><input name="a" value="1"></form></${TAG}>`);
      expect(el.listenFor).toEqual(["lifecycle:connected"]);
      expect(acts.map((a) => a.trigger)).toEqual(["lifecycle"]);
      const event = submit(el.querySelector("form")!);
      expect(acts).toHaveLength(1);
      expect(event.defaultPrevented).toBe(false);
    });

    it("connecting never sends a form: not its direct child, not form-ref's", () => {
      fixture<El>(`<${TAG} id="child"><form><input name="a" value="1"></form></${TAG}>
        <${TAG} id="named" form-ref="#f"></${TAG}><form id="f"><input name="b" value="2"></form>`);
      expect(acts).toMatchObject([
        { by: "child", trigger: "lifecycle", form: null, submitter: null, payload: null },
        { by: "named", trigger: "lifecycle", form: null, submitter: null, payload: null },
      ]);
    });

    it("an address change never sends a form either", () => {
      const el = fixture<El>(`<${TAG}><form><input name="a" value="1"></form></${TAG}>`);
      el.testAddress = "/b";
      expect(acts.map((a) => [a.trigger, a.payload])).toEqual([
        ["lifecycle", null],
        ["lifecycle", null],
      ]);
    });

    it("the connect fire sends nothing without a form of its own", () => {
      fixture<El>(`<${TAG}><div><form><input name="a" value="1"></form></div></${TAG}>`);
      expect(acts[0]).toMatchObject({ form: null, payload: null });
    });
  });

  describe("its form", () => {
    it("takes its direct-child form's submit: prevents it, sends the form", () => {
      const el = fixture<El>(`<${TAG} id="p" ${S}>
        <form><input name="n" type="number" value="2"><button name="go" value="1">Go</button></form>
      </${TAG}>`);
      const form = el.querySelector("form")!;
      const button = el.querySelector("button")!;
      const event = submit(form, button);
      expect(event.defaultPrevented).toBe(true);
      expect((event as any)[PROVIDABLE_TAKEN]).toBe(true);
      expect(acts).toEqual([
        {
          by: "p",
          trigger: "event",
          verb: null,
          form,
          submitter: button,
          payload: { n: 2, go: "1" },
          event,
        },
      ]);
    });

    it("a deeper form is not its form: fires without a body, native submit kept", () => {
      const el = fixture<El>(`<${TAG} ${S}><div><form><input name="a" value="1"></form></div></${TAG}>`);
      const event = submit(el.querySelector("form")!);
      expect(acts).toHaveLength(1);
      expect(acts[0]).toMatchObject({ form: null, submitter: null, payload: null });
      expect(event.defaultPrevented).toBe(false);
    });

    it("never reads the body from the event target", () => {
      const el = fixture<El>(`<${TAG} listen-for="input">
        <form id="own"><input name="a" value="own"></form>
        <div><form><input name="q" value="ab"></form></div>
      </${TAG}>`);
      el.querySelector("[name=q]")!.dispatchEvent(new Event("input", { bubbles: true }));
      expect(acts[0].form?.id).toBe("own");
      expect(acts[0].payload).toEqual({ a: "own" });
    });

    it("several forms: the one the event is in, else the first", () => {
      const el = fixture<El>(`<${TAG} listen-for="change click">
        <form id="a"><input name="x" value="1"></form>
        <form id="b"><input name="y" value="2"></form>
        <button type="button"></button>
      </${TAG}>`);
      el.querySelector("[name=y]")!.dispatchEvent(new Event("change", { bubbles: true }));
      el.querySelector("button")!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      expect(acts.map((a) => a.form?.id)).toEqual(["b", "a"]);
    });

    it("a submitter of another form is no submitter", () => {
      const el = fixture<El>(`<${TAG} ${S} form-ref="#f">
        <form id="g"><button name="go" value="1"></button></form>
      </${TAG}><form id="f"><input name="a" value="1"></form>`);
      submit(el.querySelector("form")!, el.querySelector("button")!);
      expect(acts[0]).toMatchObject({ submitter: null, payload: { a: "1" } });
    });

    it("leaves a method=dialog submit alone (submitter formmethod first)", () => {
      const el = fixture<El>(`<${TAG} ${S}>
        <form method="DIALOG"><button id="close"></button><button id="send" formmethod="post"></button></form>
        <form><button formmethod="dialog"></button></form>
      </${TAG}>`);
      const [dialogForm, plainForm] = Array.from(el.querySelectorAll("form"));
      const closing = submit(dialogForm, el.querySelector<HTMLElement>("#close")!);
      const overridden = submit(plainForm, plainForm.querySelector("button")!);
      expect(closing.defaultPrevented).toBe(false);
      expect(overridden.defaultPrevented).toBe(false);
      expect(acts).toEqual([]);
      submit(dialogForm, el.querySelector<HTMLElement>("#send")!);
      expect(acts).toHaveLength(1);
    });

    it("leaves a submit another listener prevented alone (veto)", () => {
      const el = fixture<El>(`<${TAG} ${S}><form></form></${TAG}>`);
      const form = el.querySelector("form")!;
      form.addEventListener("submit", (e) => e.preventDefault());
      const event = submit(form);
      expect(acts).toEqual([]);
      expect((event as any)[PROVIDABLE_TAKEN]).toBeUndefined();
    });

    it("prevents only submit: other events keep their default", () => {
      const el = fixture<El>(`<${TAG} listen-for="click"><button type="button"></button></${TAG}>`);
      const event = new MouseEvent("click", { bubbles: true, cancelable: true });
      el.querySelector("button")!.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(false);
      expect(acts).toHaveLength(1);
      expect(acts[0].form).toBeNull();
      expect(acts[0].payload).toBeNull();
    });

    it("ignores its own <tag>-* events but counts native events on itself", () => {
      const el = fixture<El>(`<${TAG} listen-for="${TAG}-success click">text</${TAG}>`);
      el.dispatchEvent(new CustomEvent(`${TAG}-success`, { bubbles: true }));
      expect(acts).toHaveLength(0);
      el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      expect(acts).toHaveLength(1);
    });
  });

  describe("nesting", () => {
    it("every listening provider acts; only the owner sends and prevents", () => {
      fixture<El>(`<${TAG} id="outer" ${S}><${TAG} id="inner" ${S}><form><input name="a" value="1"></form></${TAG}></${TAG}>`);
      const event = submit(document.querySelector("form")!);
      expect(by()).toEqual(["inner", "outer"]);
      expect(acts.map((a) => a.payload)).toEqual([{ a: "1" }, null]);
      expect(event.defaultPrevented).toBe(true);
    });

    it("nested providers listening for a custom event all act", () => {
      fixture<El>(`<${TAG} id="outer" listen-for="modal-close"><${TAG} id="inner" listen-for="modal-close"><p></p></${TAG}></${TAG}>`);
      document.querySelector("p")!.dispatchEvent(new CustomEvent("modal-close", { bubbles: true }));
      expect(by()).toEqual(["inner", "outer"]);
    });

    it("a form two providers own is sent by both", () => {
      fixture<El>(`<section>
        <${TAG} id="child" ${S}><form id="f"><input name="a" value="1"></form></${TAG}>
        <${TAG} id="far" ${S} form-ref="#f"></${TAG}>
        <${TAG} id="other" ${S}></${TAG}>
      </section>`);
      const event = submit(document.querySelector("form")!);
      expect(by()).toEqual(["child", "far"]);
      expect(acts.map((a) => a.payload)).toEqual([{ a: "1" }, { a: "1" }]);
      expect(event.defaultPrevented).toBe(true);
    });

    it("an outer owner is not vetoed by the inner provider's prevent", () => {
      fixture<El>(`<${TAG} id="outer" ${S} form-ref=":scope form"><${TAG} id="inner" ${S}><form></form></${TAG}></${TAG}>`);
      submit(document.querySelector("form")!);
      expect(by()).toEqual(["inner", "outer"]);
      expect(acts.every((a) => a.form)).toBe(true);
    });
  });

  describe("form-ref", () => {
    it("hears a form outside the element, at document", () => {
      fixture<El>(`<section>
        <form id="f"><input name="a" value="1"></form>
        <form id="g"></form>
        <${TAG} id="p" ${S} form-ref="#f"></${TAG}>
      </section>`);
      submit(document.getElementById("g") as HTMLFormElement);
      expect(acts).toEqual([]);
      const event = submit(document.getElementById("f") as HTMLFormElement);
      expect(by()).toEqual(["p"]);
      expect(acts[0].payload).toEqual({ a: "1" });
      expect(event.defaultPrevented).toBe(true);
    });

    it("hears an ancestor form named by form-ref", () => {
      fixture<El>(`<form id="f"><input name="a" value="1"><${TAG} id="p" ${S} form-ref="#f"></${TAG}></form>`);
      submit(document.getElementById("f") as HTMLFormElement);
      expect(by()).toEqual(["p"]);
    });

    it("replaces the direct child: that form's submit sends the named form, unprevented", () => {
      const el = fixture<El>(`<${TAG} ${S} form-ref="#f"><form id="g"></form></${TAG}><form id="f"><input name="a" value="1"></form>`);
      const event = submit(el.querySelector("#g") as HTMLFormElement);
      expect(acts[0].form?.id).toBe("f");
      expect(event.defaultPrevented).toBe(false);
    });

    it("stops listening at document when form-ref is removed", () => {
      const el = fixture<El>(`<section><form id="f"></form><${TAG} ${S} form-ref="#f"></${TAG}></section>`).querySelector<El>(TAG)!;
      el.removeAttribute("form-ref");
      submit(document.getElementById("f") as HTMLFormElement);
      expect(acts).toEqual([]);
    });

    it("no match when it fires: nothing sent, is-error, <tag>-error, console error", async () => {
      const error = vi.spyOn(KitLogger, "error").mockImplementation(() => {});
      const el = fixture<El>(`<${TAG} listen-for="click" form-ref="#nope"><button type="button"></button></${TAG}>`);
      const onError = vi.fn();
      el.addEventListener(`${TAG}-error`, onError);
      el.querySelector("button")!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      invokeCommand(el, "--run");
      await wait();
      expect(acts).toEqual([]);
      expect(el.isError).toBe(true);
      expect(onError).toHaveBeenCalledTimes(2);
      expect(onError.mock.calls[0][0].detail.message).toContain(`form-ref="#nope" matches no <form>`);
      expect(error).toHaveBeenCalledTimes(2);
    });

    it("an invalid selector takes the missing-form path instead of throwing", () => {
      const error = vi.spyOn(KitLogger, "error").mockImplementation(() => {});
      const el = fixture<El>(`<${TAG} ${S} form-ref="#f["><form></form></${TAG}>`);
      const onError = vi.fn();
      el.addEventListener(`${TAG}-error`, onError);
      expect(() => submit(el.querySelector("form")!)).not.toThrow();
      expect(acts).toEqual([]);
      expect(el.isError).toBe(true);
      expect(onError).toHaveBeenCalledOnce();
      expect(error).toHaveBeenCalledOnce();
    });

    it("no match on connect: no lookup, no error; it acts without a form", () => {
      const error = vi.spyOn(KitLogger, "error").mockImplementation(() => {});
      const el = fixture<El>(`<${TAG} form-ref="#nope"></${TAG}>`);
      expect(acts).toMatchObject([{ trigger: "lifecycle", form: null }]);
      expect(error).not.toHaveBeenCalled();
      expect(el.isError).toBeFalsy();
    });

    it("resolves :scope selectors without writing its own attribute", async () => {
      const el = fixture<El>(`<${TAG} listen-for=""></${TAG}>`);
      el.innerHTML = `<div><form><input name="a" value="1"></form></div>`;
      el.setAttribute("form-ref", ":scope > div > form");
      const setAttribute = vi.spyOn(el, "setAttribute");
      invokeCommand(el, "--run");
      await wait();
      expect(acts.at(-1)?.payload).toEqual({ a: "1" });
      expect(
        setAttribute.mock.calls.filter(([name]) => name.startsWith("n-util-")),
      ).toEqual([]);
    });
  });

  describe("lifecycle", () => {
    it("acts again when the address changes while connected", () => {
      const el = fixture<El>(`<${TAG} listen-for="submit lifecycle:connected"></${TAG}>`);
      el.setAttribute("test-address", "/b");
      expect(acts.map((a) => a.trigger)).toEqual(["lifecycle", "lifecycle"]);
    });

    it("an address change without lifecycle:connected does nothing", () => {
      const el = fixture<El>(`<${TAG} ${S}></${TAG}>`);
      el.setAttribute("test-address", "/b");
      expect(acts).toEqual([]);
    });

    it("an address change while detached waits for the reconnect", async () => {
      const el = fixture<El>(`<${TAG}></${TAG}>`);
      const host = el.parentElement!;
      el.remove();
      await wait();
      el.setAttribute("test-address", "/b");
      expect(acts).toHaveLength(1);
      host.append(el);
      expect(acts).toHaveLength(2);
    });

    it("acts on a real reconnect, not on a move", async () => {
      const el = fixture<El>(`<${TAG}></${TAG}>`);
      const host = el.parentElement!;
      host.append(document.createElement("hr"));
      host.append(el); // sync re-append: a move
      await wait();
      expect(acts).toHaveLength(1);
      el.remove();
      await wait();
      host.append(el);
      expect(acts).toHaveLength(2);
    });

    it("a listen-for change while detached leaves no stale listener", async () => {
      const el = fixture<El>(`<${TAG} ${S}><form><input name="a"></form></${TAG}>`);
      const host = el.parentElement!;
      el.remove();
      await wait();
      el.setAttribute("listen-for", "change");
      host.append(el);
      submit(el.querySelector("form")!);
      expect(acts).toEqual([]);
      el.querySelector("input")!.dispatchEvent(new Event("change", { bubbles: true }));
      expect(acts).toHaveLength(1);
    });

    it("keeps hearing events after a real reconnect", async () => {
      const el = fixture<El>(`<${TAG} ${S}><form></form></${TAG}>`);
      const host = el.parentElement!;
      el.remove();
      await wait();
      host.append(el);
      submit(el.querySelector("form")!);
      expect(acts).toHaveLength(1);
    });

    it("warns once and drops lifecycle:disconnected / adopted / unknown", async () => {
      const warn = vi.spyOn(KitLogger, "warn").mockImplementation(() => {});
      const el = fixture<El>(`<${TAG} listen-for="lifecycle:disconnected lifecycle:nope submit"><form></form></${TAG}>`);
      el.setAttribute("listen-for", "lifecycle:adopted submit");
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0]).toContain("lifecycle:nope lifecycle:disconnected");
      el.remove();
      await wait();
      expect(acts).toEqual([]);
    });

  });

  describe("listen-for", () => {
    it("rebinds when listen-for changes", () => {
      const el = fixture<El>(`<${TAG} ${S}><form><input name="a"></form></${TAG}>`);
      el.setAttribute("listen-for", "change");
      submit(el.querySelector("form")!);
      expect(acts).toEqual([]);
      el.querySelector("input")!.dispatchEvent(new Event("change", { bubbles: true }));
      expect(acts).toHaveLength(1);
    });

    it("an empty listen-for hears nothing: commands only", async () => {
      const el = fixture<El>(`<${TAG} listen-for=""><form></form></${TAG}>`);
      const event = submit(el.querySelector("form")!);
      expect(event.defaultPrevented).toBe(false);
      invokeCommand(el, "--run");
      await wait();
      expect(acts.map((a) => a.trigger)).toEqual(["command"]);
    });
  });

  describe("commands", () => {
    it("sends the invoker's form with the invoker as submitter and the verb", async () => {
      const el = fixture<El>(`<${TAG} id="p" listen-for="">
        <form><input name="a" value="1"><button name="op" value="put" command="--put" commandfor="p">Put</button></form>
      </${TAG}>`);
      const button = el.querySelector("button")!;
      invokeCommand(el, "--put", button);
      await wait();
      expect(acts[0].trigger).toBe("command");
      expect(acts[0].verb).toBe("put");
      expect(acts[0].form).toBe(el.querySelector("form"));
      expect(acts[0].submitter).toBe(button);
      expect(acts[0].payload).toMatchObject({ a: "1" });
      expect(acts[0].event).toBeNull();
    });

    it("an invoker in a form it does not own sends its own first form, without a submitter", async () => {
      const el = fixture<El>(`<${TAG} listen-for="">
        <form id="own"><input name="a" value="1"></form>
        <div><form id="other"><button type="button"></button></form></div>
      </${TAG}>`);
      invokeCommand(el, "--put", el.querySelector("button"));
      await wait();
      expect(acts[0].form?.id).toBe("own");
      expect(acts[0].submitter).toBeNull();
      expect(acts[0].payload).toEqual({ a: "1" });
    });

    it("a button anywhere else sends the first form-ref form", async () => {
      const el = fixture<El>(`<${TAG} listen-for="" form-ref="#f"></${TAG}>`);
      const form = document.createElement("form");
      form.id = "f";
      form.innerHTML = `<input name="b" value="2">`;
      document.body.append(form);
      const button = document.createElement("button");
      document.body.append(button);
      invokeCommand(el, "--run", button);
      await wait();
      expect(acts[0].verb).toBeNull();
      expect(acts[0].form).toBe(form);
      expect(acts[0].submitter).toBeNull();
      expect(acts[0].payload).toEqual({ b: "2" });
    });

    it("sends no form without a form of its own", async () => {
      const el = fixture<El>(`<${TAG} listen-for=""><div><form></form></div></${TAG}>`);
      invokeCommand(el, "--get", el.querySelector("form"));
      await wait();
      expect(acts[0].verb).toBe("get");
      expect(acts[0].form).toBeNull();
      expect(acts[0].submitter).toBeNull();
      expect(acts[0].payload).toBeNull();
    });
  });
});

describe("parseMessage", () => {
  it("parses JSON text, keeps other text as a string and non-text as it is", () => {
    expect(parseMessage(`{"a":[1,true,null]}`)).toEqual({ a: [1, true, null] });
    expect(parseMessage("42")).toBe(42);
    expect(parseMessage("hello")).toBe("hello");
    expect(parseMessage("")).toBe("");
    const buf = new ArrayBuffer(1);
    expect(parseMessage(buf)).toBe(buf);
  });
});
