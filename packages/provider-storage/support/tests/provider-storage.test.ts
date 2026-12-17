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
  waitForEvent,
} from "@excom/nucleus-test";
import "../../index";
import type { ProviderStorageChangedEvent } from "../../index";

const mount = (attrs = "") =>
  fixture<HTMLProviderStorageElement>(
    `<provider-storage ${attrs}></provider-storage>`,
  );

/** Simulate another tab writing `key` in `storageArea`. */
const otherTabWrites = (
  key: string | null,
  newValue: unknown,
  storageArea: Storage = localStorage,
) => {
  const oldValue = key === null ? null : storageArea.getItem(key);
  if (key === null) {
    storageArea.clear();
  } else if (newValue === null) {
    storageArea.removeItem(key);
  } else {
    storageArea.setItem(key, JSON.stringify(newValue));
  }
  window.dispatchEvent(
    new StorageEvent("storage", {
      key,
      oldValue,
      newValue: key === null || newValue === null ? null : JSON.stringify(newValue),
      storageArea,
    }),
  );
};

const stored = (key: string, store: Storage = localStorage) =>
  JSON.parse(store.getItem(key) ?? "null");

/** A provider wrapping a form with `fields`; returns both. */
const withForm = (attrs: string, fields: string) => {
  const el = fixture<HTMLProviderStorageElement>(
    `<provider-storage ${attrs}><form>${fields}</form></provider-storage>`,
  );
  return { el, form: el.querySelector("form")! };
};

describe("provider-storage", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    localStorage.clear();
    sessionStorage.clear();
  });

  it("reads data from localStorage", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
    });
    store.set("test-key", JSON.stringify({ ok: true }));

    const el = mount();
    el.setAttribute("key-name", "test-key");

    expect(el).dom.to.equalTag(
      `<provider-storage is-success key-name="test-key"></provider-storage>`,
    );
    expect(el.provision).toEqual({ ok: true });
  });

  describe("reading", () => {
    beforeEach(() => {
      localStorage.setItem("prefs", JSON.stringify({ theme: "dark" }));
      localStorage.setItem("count", "42");
      localStorage.setItem(
        "nested",
        JSON.stringify({ a: { b: [1, 2, { c: "d" }] } }),
      );
    });

    it("does nothing until key-name is set", () => {
      const el = mount();
      expect(el).dom.to.equalTag(`<provider-storage></provider-storage>`);
      expect(el.provision).toBe(null);
      expect(el.isSuccess).toBeFalsy();
      expect(el.isError).toBeFalsy();
    });

    it("reads on connect when key-name is present in the markup", () => {
      const el = mount(`key-name="prefs"`);
      expect(el).dom.to.equalTag(
        `<provider-storage is-success key-name="prefs"></provider-storage>`,
      );
      expect(el.provision).toEqual({ theme: "dark" });
    });

    it("parses primitives and nested structures", () => {
      const el = mount(`key-name="count"`);
      expect(el.provision).toBe(42);

      el.keyName = "nested";
      expect(el.provision).toEqual({ a: { b: [1, 2, { c: "d" }] } });
    });

    it("reads null for a missing key and still reports success", () => {
      const el = mount(`key-name="does-not-exist"`);
      expect(el).dom.to.equalTag(
        `<provider-storage is-success key-name="does-not-exist"></provider-storage>`,
      );
      expect(el.provision).toBe(null);
      expect(el.isError).toBe(false);
    });

    it("re-reads when key-name changes", () => {
      const el = mount(`key-name="prefs"`);
      expect(el.provision).toEqual({ theme: "dark" });

      el.setAttribute("key-name", "count");
      expect(el.provision).toBe(42);

      el.keyName = "prefs";
      expect(el.provision).toEqual({ theme: "dark" });
    });

    it("re-reads the current value when key-name is toggled off and on", () => {
      const el = mount(`key-name="prefs"`);
      expect(el.provision).toEqual({ theme: "dark" });

      // a same-tab write is not picked up on its own…
      localStorage.setItem("prefs", JSON.stringify({ theme: "light" }));
      expect(el.provision).toEqual({ theme: "dark" });

      // …until key-name is re-set (the documented workaround)
      el.keyName = "";
      el.keyName = "prefs";
      expect(el.provision).toEqual({ theme: "light" });
    });

    it("clears provision and both states when key-name is removed", () => {
      const el = mount(`key-name="prefs"`);
      expect(el.provision).toEqual({ theme: "dark" });

      el.removeAttribute("key-name");

      expect(el).dom.to.equalTag(`<provider-storage></provider-storage>`);
      expect(el.provision).toBe(null);
      expect(el.isSuccess).toBe(false);
      expect(el.isError).toBe(false);
    });

    it("clears is-error too when key-name is removed", () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      localStorage.setItem("broken", "{not json");
      const el = mount(`key-name="broken"`);
      expect(el.isError).toBe(true);

      el.keyName = null as unknown as string;

      expect(el).dom.to.equalTag(`<provider-storage></provider-storage>`);
      expect(el.isError).toBe(false);
    });

    it("reading never writes to either store", () => {
      // seeded so a read has something to (wrongly) rewrite or evict
      localStorage.setItem("prefs", JSON.stringify({ theme: "dark" }));
      localStorage.setItem("count", "42");
      sessionStorage.setItem("count", "7");
      const before = [localStorage, sessionStorage].map((s) => ({ ...s }));
      // instance spies: happy-dom's storages need not go through the prototype
      const spies = [localStorage, sessionStorage].flatMap((s) =>
        (["setItem", "removeItem", "clear"] as const).map((m) =>
          vi.spyOn(s, m),
        ),
      );

      const el = mount(`key-name="prefs"`);
      el.keyName = "count";
      el.storeName = "session";
      el.removeAttribute("key-name");
      el.remove();

      spies.forEach((spy) => expect(spy).not.toHaveBeenCalled());
      expect([localStorage, sessionStorage].map((s) => ({ ...s }))).toEqual(
        before,
      );
    });
  });

  describe("store-name", () => {
    beforeEach(() => {
      localStorage.setItem("prefs", JSON.stringify({ from: "local" }));
      sessionStorage.setItem("prefs", JSON.stringify({ from: "session" }));
    });

    it("defaults to localStorage", () => {
      const el = mount(`key-name="prefs"`);
      expect(el.provision).toEqual({ from: "local" });
      expect(el.storeName).toBeFalsy();
    });

    it("reads sessionStorage with store-name=\"session\"", () => {
      const el = mount(`key-name="prefs" store-name="session"`);
      expect(el).dom.to.equalTag(
        `<provider-storage is-success key-name="prefs" store-name="session"></provider-storage>`,
      );
      expect(el.provision).toEqual({ from: "session" });
    });

    it("treats an explicit store-name=\"local\" as localStorage", () => {
      const el = mount(`key-name="prefs" store-name="local"`);
      expect(el.provision).toEqual({ from: "local" });
    });

    it("re-reads from the other store when store-name changes", () => {
      const el = mount(`key-name="prefs"`);
      expect(el.provision).toEqual({ from: "local" });

      el.setAttribute("store-name", "session");
      expect(el.provision).toEqual({ from: "session" });

      el.storeName = "local";
      expect(el.provision).toEqual({ from: "local" });
    });

    it("falls back to localStorage when store-name is removed", () => {
      const el = mount(`key-name="prefs" store-name="session"`);
      expect(el.provision).toEqual({ from: "session" });

      el.removeAttribute("store-name");
      expect(el.provision).toEqual({ from: "local" });
      expect(el.isSuccess).toBe(true);
    });

    it("does not read when store-name is set without key-name", () => {
      const el = mount(`store-name="session"`);
      const spy = vi.fn();
      el.addEventListener("neutron-provision", spy);

      el.storeName = "local";

      expect(spy).not.toHaveBeenCalled();
      expect(el.isSuccess).toBeFalsy();
      expect(el.provision).toBe(null);
    });

    it("reads a missing session key as null", () => {
      const el = mount(`key-name="nope" store-name="session"`);
      expect(el.provision).toBe(null);
      expect(el.isSuccess).toBe(true);
    });
  });

  describe("errors", () => {
    it("sets is-error when the stored value is not valid JSON", () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      localStorage.setItem("broken", "{not json");

      const el = mount(`key-name="broken"`);

      expect(el).dom.to.equalTag(
        `<provider-storage is-error key-name="broken"></provider-storage>`,
      );
      expect(el.isSuccess).toBe(false);
      expect(el.provision).toBe(null);
      expect(errorSpy).toHaveBeenCalledTimes(1);
      expect(errorSpy.mock.calls[0].join(" ")).toMatch(/provider-storage/);
    });

    it("nulls the provision when a later read fails", () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      localStorage.setItem("good", JSON.stringify(["a"]));
      localStorage.setItem("bad", "undefined");

      const el = mount(`key-name="good"`);
      expect(el.provision).toEqual(["a"]);

      el.keyName = "bad";
      expect(el.isError).toBe(true);
      expect(el.isSuccess).toBe(false);
      expect(el.provision).toBe(null);
    });

    it("recovers from an error when key-name moves to a valid key", () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      localStorage.setItem("bad", "<html>");
      localStorage.setItem("good", "true");

      const el = mount(`key-name="bad"`);
      expect(el.isError).toBe(true);

      el.keyName = "good";
      expect(el).dom.to.equalTag(
        `<provider-storage is-success key-name="good"></provider-storage>`,
      );
      expect(el.provision).toBe(true);
    });
  });

  describe("provision", () => {
    it("publishes every read with neutron-provision", async () => {
      localStorage.setItem("prefs", JSON.stringify({ theme: "dark" }));
      const el = mount();

      await waitForEvent(el, "neutron-provision", () => {
        el.setAttribute("key-name", "prefs");
      });
      expect(el.provision).toEqual({ theme: "dark" });
    });

    it("bubbles neutron-provision to ancestors", () => {
      localStorage.setItem("prefs", "1");
      const el = mount();
      const spy = vi.fn();
      el.parentElement!.addEventListener("neutron-provision", spy);

      el.keyName = "prefs";

      expect(spy).toHaveBeenCalledTimes(1);
      expect((spy.mock.calls[0][0] as Event).target).toBe(el);
    });
  });

  describe("writing", () => {
    it("put stores the submitted form; provision is the stored value", () => {
      localStorage.setItem("draft", JSON.stringify({ old: true }));
      const { el, form } = withForm(
        `key-name="draft" store-method="put" listen-for="submit"`,
        `<input name="title" value="Hi"><input name="n" type="number" value="2">`,
      );
      expect(el.provision).toBe(null);
      const changed = vi.fn();
      el.addEventListener("provider-storage-changed", changed);

      form.requestSubmit();

      expect(stored("draft")).toEqual({ title: "Hi", n: 2 });
      expect(el.provision).toEqual({ title: "Hi", n: 2 });
      expect(el).dom.to.equalTag(
        `<provider-storage is-success key-name="draft" store-method="put" listen-for="submit"></provider-storage>`,
      );
      const e = changed.mock.calls[0][0] as ProviderStorageChangedEvent;
      expect(e.detail).toEqual({
        keyName: "draft",
        oldValue: { old: true },
        newValue: { title: "Hi", n: 2 },
      });
    });

    it("the form's method picks the write: submit button > form > store-method", () => {
      const { form } = withForm(
        `key-name="k" store-method="put" listen-for="submit"`,
        `<input name="a" value="1"><button id="patch" formmethod="patch"></button>`,
      );
      form.requestSubmit();
      expect(stored("k")).toEqual({ a: "1" });
      localStorage.removeItem("k");
      form.setAttribute("method", "POST");
      form.setAttribute("action", "/api/ignored");
      form.requestSubmit();
      expect(stored("k")).toEqual([{ a: "1" }]);
      form.setAttribute("method", "get"); // no write verb: store-method
      form.requestSubmit();
      expect(stored("k")).toEqual({ a: "1" });
      localStorage.setItem("k", JSON.stringify({ b: "keep" }));
      form.requestSubmit(form.querySelector<HTMLButtonElement>("#patch"));
      expect(stored("k")).toEqual({ b: "keep", a: "1" });
    });

    it("without store-method: put with a form, get without", () => {
      localStorage.setItem("k", JSON.stringify({ old: 1 }));
      const reader = mount(`key-name="k"`);
      expect(reader.provision).toEqual({ old: 1 });
      const { form } = withForm(`key-name="k" listen-for="submit"`, `<input name="a" value="1">`);
      form.requestSubmit();
      expect(stored("k")).toEqual({ a: "1" });
    });

    it("patch merges the form into the stored object (RFC 7386)", () => {
      localStorage.setItem(
        "prefs",
        JSON.stringify({ theme: "dark", size: 2, nested: { a: 1, b: 2 }, list: [1] }),
      );
      const { form } = withForm(
        `key-name="prefs" store-method="patch" listen-for="submit"`,
        `<input name="theme" value="light"><input name="nested.b" value="3"><input name="list[]" value="9">`,
      );
      form.requestSubmit();
      expect(stored("prefs")).toEqual({
        theme: "light",
        size: 2,
        nested: { a: 1, b: "3" },
        list: ["9"],
      });
    });

    it("patch starts an object when the key is absent", () => {
      const { form } = withForm(
        `key-name="p" store-method="patch" listen-for="submit"`,
        `<input name="a" value="1">`,
      );
      form.requestSubmit();
      expect(stored("p")).toEqual({ a: "1" });
    });

    it("post appends the form to the stored list, starting one when absent", () => {
      const { el, form } = withForm(
        `key-name="items" store-method="post" listen-for="submit"`,
        `<input name="title" value="A">`,
      );
      form.requestSubmit();
      expect(stored("items")).toEqual([{ title: "A" }]);
      form.querySelector("input")!.value = "B";
      form.requestSubmit();
      expect(stored("items")).toEqual([{ title: "A" }, { title: "B" }]);
      expect(el.provision).toEqual([{ title: "A" }, { title: "B" }]);
    });

    it("post onto a stored non-list is an error and writes nothing", () => {
      const log = vi.spyOn(KitLogger, "error").mockImplementation(() => {});
      localStorage.setItem("items", JSON.stringify({ not: "a list" }));
      const { el, form } = withForm(
        `key-name="items" store-method="post" listen-for="submit"`,
        `<input name="title" value="A">`,
      );
      const onError = vi.fn();
      el.addEventListener("provider-storage-error", onError);
      form.requestSubmit();
      expect(stored("items")).toEqual({ not: "a list" });
      expect(el.isError).toBe(true);
      expect(el.isSuccess).toBe(false);
      expect(log).toHaveBeenCalledTimes(1);
      expect(onError.mock.calls[0][0].detail.message).toMatch(/not an array/);
    });

    it("patch / post over a stored value that is not JSON is an error; put overwrites it", () => {
      vi.spyOn(KitLogger, "error").mockImplementation(() => {});
      localStorage.setItem("k", "{broken");
      const { el, form } = withForm(
        `key-name="k" store-method="patch" listen-for="submit"`,
        `<input name="a" value="1">`,
      );
      form.requestSubmit();
      expect(localStorage.getItem("k")).toBe("{broken");
      expect(el.isError).toBe(true);

      el.storeMethod = "put";
      form.requestSubmit();
      expect(stored("k")).toEqual({ a: "1" });
      expect(el).dom.to.equalTag(
        `<provider-storage is-success key-name="k" store-method="put" listen-for="submit"></provider-storage>`,
      );
    });

    it("a refused write (quota) sets is-error and keeps provision", async () => {
      const log = vi.spyOn(KitLogger, "error").mockImplementation(() => {});
      vi.stubGlobal("localStorage", {
        getItem: () => JSON.stringify({ a: "0" }),
        setItem: () => {
          throw new DOMException("full", "QuotaExceededError");
        },
      });
      const { el, form } = withForm(
        `key-name="k" listen-for="submit"`,
        `<input name="a" value="1">`,
      );
      invokeCommand(el, "--get");
      await wait();
      expect(el.provision).toEqual({ a: "0" });
      form.requestSubmit();
      expect(el.isError).toBe(true);
      expect(el.isSuccess).toBe(false);
      expect(el.provision).toEqual({ a: "0" });
      expect(log).toHaveBeenCalledTimes(1);
    });

    it("delete removes the key", async () => {
      localStorage.setItem("k", "1");
      const el = mount(`key-name="k"`);
      expect(el.provision).toBe(1);
      invokeCommand(el, "--delete");
      await wait();
      expect(localStorage.getItem("k")).toBe(null);
      expect(el.provision).toBe(null);
      expect(el.isSuccess).toBe(true);
    });

    it("a command verb beats the form and store-method and sends its form", async () => {
      localStorage.setItem("k", JSON.stringify({ a: "0", b: "keep" }));
      const { el } = withForm(
        `id="store" key-name="k" store-method="put" listen-for=""`,
        `<input name="a" value="1"><button type="button" command="--patch" commandfor="store">Save</button>`,
      );
      el.querySelector("form")!.setAttribute("method", "post");
      invokeCommand(el, "--patch", el.querySelector("button")!);
      await wait();
      expect(stored("k")).toEqual({ a: "1", b: "keep" });
    });

    it("--get re-reads a value app code wrote", async () => {
      const el = mount(`key-name="k"`);
      localStorage.setItem("k", "5");
      invokeCommand(el, "--get");
      await wait();
      expect(el.provision).toBe(5);
    });

    it("a write without a form warns and writes nothing", async () => {
      const warn = vi.spyOn(KitLogger, "warn").mockImplementation(() => {});
      const setItem = vi.fn();
      vi.stubGlobal("localStorage", { getItem: () => null, setItem });
      const el = mount(`key-name="k" listen-for=""`);
      invokeCommand(el, "--post");
      await wait();
      expect(setItem).not.toHaveBeenCalled();
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0].join(" ")).toMatch(/post: no form to store/);
    });

    it("form-ref matching no form: nothing written, is-error, provider-storage-error, console error", async () => {
      const log = vi.spyOn(KitLogger, "error").mockImplementation(() => {});
      const setItem = vi.spyOn(localStorage, "setItem");
      const el = mount(`key-name="k" listen-for="" form-ref="#nope"`);
      const onError = vi.fn();
      el.addEventListener("provider-storage-error", onError);
      invokeCommand(el, "--put");
      await wait();
      expect(setItem).not.toHaveBeenCalled();
      expect(el.isError).toBe(true);
      expect(onError).toHaveBeenCalledOnce();
      expect(log).toHaveBeenCalledTimes(1);
    });

    it("an unknown store-method warns and does nothing, inherited names included", () => {
      const warn = vi.spyOn(KitLogger, "warn").mockImplementation(() => {});
      localStorage.setItem("k", "1");
      const { form } = withForm(
        `key-name="k" store-method="constructor" listen-for="submit"`,
        `<input name="a" value="1">`,
      );
      form.requestSubmit();
      expect(warn.mock.calls[0].join(" ")).toMatch(/unknown store-method "constructor"/);
      expect(localStorage.getItem("k")).toBe("1");
    });

    it("connecting never writes its form: a saved draft survives connect and reinsert", async () => {
      localStorage.setItem("draft", JSON.stringify({ note: "saved" }));
      const { el } = withForm(`key-name="draft"`, `<textarea name="note"></textarea>`);
      expect(stored("draft")).toEqual({ note: "saved" });
      expect(el.provision).toEqual({ note: "saved" });
      const host = el.parentElement!;
      el.remove();
      await wait();
      host.append(el);
      expect(stored("draft")).toEqual({ note: "saved" });
    });

    it("a key-name change reads; it never copies the form", () => {
      localStorage.setItem("b", JSON.stringify({ note: "b" }));
      const { el } = withForm(`key-name="a"`, `<textarea name="note">typed</textarea>`);
      el.keyName = "b";
      expect(stored("b")).toEqual({ note: "b" });
      expect(localStorage.getItem("a")).toBe(null);
      expect(el.provision).toEqual({ note: "b" });
    });

    it("a write store-method does not apply to connect: it reads", () => {
      localStorage.setItem("k", "1");
      const el = mount(`key-name="k" store-method="delete"`);
      expect(localStorage.getItem("k")).toBe("1");
      expect(el.provision).toBe(1);
    });

    it("patch with null removes the key (RFC 7386)", () => {
      localStorage.setItem("p", JSON.stringify({ keep: 1, drop: 2, deep: { x: 1, y: 2 } }));
      const el = mount(`key-name="p" listen-for=""`) as HTMLProviderStorageElement & {
        _act: (action: object) => void;
      };
      el._act({
        trigger: "command",
        verb: "patch",
        form: null,
        submitter: null,
        payload: { drop: null, deep: { y: null }, add: [1] },
      });
      expect(stored("p")).toEqual({ keep: 1, deep: { x: 1 }, add: [1] });
    });

    it("a writer listening for provider-storage-changed does not loop on its own", () => {
      const log = vi.spyOn(KitLogger, "error").mockImplementation(() => {});
      const setItem = vi.spyOn(localStorage, "setItem");
      const writer = fixture<HTMLProviderStorageElement>(`<provider-storage key-name="k" store-method="post" listen-for="submit provider-storage-changed">
        <form><input name="a" value="1"></form>
        <provider-storage key-name="k"></provider-storage>
      </provider-storage>`);
      writer.querySelector("form")!.requestSubmit();
      expect(log).not.toHaveBeenCalled();
      expect(stored("k")).toEqual([{ a: "1" }]);
      expect(setItem).toHaveBeenCalledTimes(1);
      writer.querySelector("form")!.requestSubmit();
      expect(stored("k")).toEqual([{ a: "1" }, { a: "1" }]);
    });

    it("listen-for without lifecycle:connected does not read on connect", () => {
      localStorage.setItem("k", "1");
      const el = mount(`key-name="k" listen-for="submit"`);
      expect(el.provision).toBe(null);
      el.keyName = "other";
      expect(el.isSuccess).toBeFalsy();
    });

    it("works in sessionStorage", () => {
      const { form } = withForm(
        `key-name="k" store-name="session" store-method="put" listen-for="submit"`,
        `<input name="a" value="1">`,
      );
      form.requestSubmit();
      expect(stored("k", sessionStorage)).toEqual({ a: "1" });
      expect(localStorage.getItem("k")).toBe(null);
    });
  });

  describe("validation", () => {
    const mountRequired = (listenFor: string, formAttrs = "") => {
      const el = fixture<HTMLProviderStorageElement>(`<provider-storage id="store" key-name="k" listen-for="${listenFor}">
        <form ${formAttrs}><input name="note" required><button type="button" command="--put" commandfor="store">Save</button></form>
      </provider-storage>`);
      const input = el.querySelector("input")!;
      const report = vi.spyOn(el.querySelector("form")!, "reportValidity");
      const changed = vi.fn();
      el.addEventListener("provider-storage-changed", changed);
      const fire = (type: string) =>
        input.dispatchEvent(new Event(type, { bubbles: true }));
      return { el, input, report, changed, fire };
    };

    it("an invalid form on change writes nothing and shows the browser's messages; a valid one writes", () => {
      const { el, input, report, changed, fire } = mountRequired("change");
      fire("change");
      expect(localStorage.getItem("k")).toBeNull();
      expect(changed).not.toHaveBeenCalled();
      expect(el.isSuccess).toBeFalsy();
      expect(report).toHaveBeenCalledOnce();
      input.value = "hi";
      fire("change");
      expect(stored("k")).toEqual({ note: "hi" });
    });

    it("a novalidate form writes unchecked", () => {
      const { report, fire } = mountRequired("change", "novalidate");
      fire("change");
      expect(stored("k")).toEqual({ note: "" });
      expect(report).not.toHaveBeenCalled();
    });

    it("--put with an invalid form: the browser's messages, nothing written; --get and --delete still run", async () => {
      localStorage.setItem("k", "1");
      const { el, report } = mountRequired("");
      invokeCommand(el, "--put", el.querySelector("button")!);
      await wait();
      expect(report).toHaveBeenCalledOnce();
      expect(stored("k")).toBe(1);
      invokeCommand(el, "--get", el.querySelector("button")!);
      await wait();
      expect(el.provision).toBe(1);
      invokeCommand(el, "--delete", el.querySelector("button")!);
      await wait();
      expect(localStorage.getItem("k")).toBeNull();
      expect(report).toHaveBeenCalledOnce();
    });

    it("an input trigger skips an invalid form silently", () => {
      const { report, fire } = mountRequired("input");
      fire("input");
      expect(localStorage.getItem("k")).toBeNull();
      expect(report).not.toHaveBeenCalled();
    });
  });

  describe("readers re-read when told (fetch-like)", () => {
    it("a write does not refresh other providers on the key", () => {
      const reader = mount(`key-name="k"`);
      const { el: writer, form } = withForm(
        `key-name="k" listen-for="submit"`,
        `<input name="a" value="1">`,
      );
      form.requestSubmit();
      expect(writer.provision).toEqual({ a: "1" });
      expect(reader.provision).toBe(null);
    });

    it("an outer reader re-reads on its writer's provider-storage-changed", () => {
      localStorage.setItem("k", JSON.stringify({ a: "0" }));
      const reader = fixture<HTMLProviderStorageElement>(`<provider-storage key-name="k" listen-for="lifecycle:connected provider-storage-changed">
        <provider-storage key-name="k" listen-for="submit">
          <form><input name="a" value="1"></form>
        </provider-storage>
      </provider-storage>`);
      expect(reader.provision).toEqual({ a: "0" });
      reader.querySelector("form")!.requestSubmit();
      expect(reader.provision).toEqual({ a: "1" });
    });

    it("a write in another tab is not picked up; --get reads it", async () => {
      localStorage.setItem("prefs", JSON.stringify({ theme: "dark" }));
      const el = mount(`key-name="prefs"`);
      const changed = vi.fn();
      el.addEventListener("provider-storage-changed", changed);
      otherTabWrites("prefs", { theme: "light" });
      expect(el.provision).toEqual({ theme: "dark" });
      expect(changed).not.toHaveBeenCalled();
      invokeCommand(el, "--get");
      await wait();
      expect(el.provision).toEqual({ theme: "light" });
    });
  });
});
