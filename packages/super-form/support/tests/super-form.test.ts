import "../../index";
import "@excom/provider-fetch";
import { KitLogger } from "@excom/kit-logger";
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
} from "@excom/nucleus-test";

const STATES = ["is-dirty", "is-invalid", "was-submitted"];

const FORM = `
<form>
  <input name="name" value="Ada">
  <input name="email" type="email" value="ada@example.com" required>
  <input name="volume" type="range">
  <input name="isAdmin" type="checkbox" checked>
  <input name="activity" type="radio" value="run">
  <input name="activity" type="radio" value="swim" checked>
  <select name="country">
    <option>USA</option>
    <option>CAN</option>
  </select>
  <select name="languages" multiple>
    <option selected>English</option>
    <option>French</option>
  </select>
  <textarea name="bio">Hi</textarea>
  <input name="locked" value="x" disabled>
  <button name="action" value="save">Save</button>
</form>`;

const mount = (attrs = "", children = FORM) =>
  fixture<HTMLSuperFormElement>(
    `<super-form ${attrs}>${children}</super-form>`,
  );

const states = (el: Element) => STATES.filter((name) => el.hasAttribute(name));

const control = <T extends Element = HTMLInputElement>(
  el: Element,
  name: string,
) => el.querySelector<T>(`[name="${name}"]`)!;

/** Sets a value as a user would: the live property, then `input`. */
const type = (input: HTMLInputElement | HTMLTextAreaElement, value: string) => {
  input.value = value;
  input.dispatchEvent(new Event("input", { bubbles: true }));
};

/** Commands run one microtask after dispatch; mutation records too. */
const settle = () => wait(0);

/** Stands in for a provider: a submit that reaches `document` goes nowhere. */
const blockNavigation = () => {
  const seen: SubmitEvent[] = [];
  const listener = (e: Event) => {
    seen.push(e as SubmitEvent);
    e.preventDefault();
  };
  document.addEventListener("submit", listener);
  return { seen, stop: () => document.removeEventListener("submit", listener) };
};

describe("super-form", () => {
  const level = KitLogger.level;
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
    KitLogger.level = level;
  });

  describe("dirty", () => {
    it("starts clean: defaults, a range with no value, a dropdown with no `selected`", () => {
      const el = mount();
      expect(states(el)).toEqual([]);
      expect(el.provision).toEqual({ dirty: [], errors: {} });
    });

    it("lists each edited control by name and clears when edited back", () => {
      const el = mount();
      type(control(el, "name"), "Grace");
      expect(states(el)).toEqual(["is-dirty"]);
      expect(el.provision?.dirty).toEqual(["name"]);

      type(control(el, "name"), "Ada");
      expect(states(el)).toEqual([]);
      expect(el.provision?.dirty).toEqual([]);
    });

    it("reads checkboxes, radio groups, selects and textareas", () => {
      const el = mount();
      const change = (c: Element) =>
        c.dispatchEvent(new Event("change", { bubbles: true }));
      control(el, "isAdmin").checked = false;
      el.querySelector<HTMLInputElement>('[value="run"]')!.checked = true;
      control<HTMLSelectElement>(el, "country").selectedIndex = 1;
      control<HTMLSelectElement>(el, "languages").options[1].selected = true;
      control<HTMLTextAreaElement>(el, "bio").value = "Hello";
      change(control(el, "bio"));
      expect(el.provision?.dirty).toEqual([
        "isAdmin",
        "activity",
        "country",
        "languages",
        "bio",
      ]);
    });

    it("compares with the default as the browser sanitizes it", () => {
      // as a browser: a range with no `value` holds its midpoint
      const native = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )!;
      vi.spyOn(HTMLInputElement.prototype, "value", "get").mockImplementation(
        function (this: HTMLInputElement) {
          const value = native.get!.call(this);
          return this.type === "range" && value === "" ? "50" : value;
        },
      );
      const el = mount();
      expect(control(el, "volume").value).toBe("50");
      expect(el.provision?.dirty).toEqual([]);
      type(control(el, "volume"), "80");
      expect(el.provision?.dirty).toEqual(["volume"]);
    });

    it("ignores disabled controls and buttons", () => {
      const el = mount();
      control(el, "locked").value = "y";
      control<HTMLButtonElement>(el, "action").value = "other";
      type(control(el, "name"), "Ada");
      expect(el.provision?.dirty).toEqual([]);
    });

    it("stays clean when a value is filled through its attribute (Quark `value:`)", async () => {
      const el = mount();
      const name = control(el, "name");
      name.value = "Grace";
      name.setAttribute("value", "Grace");
      await settle();
      expect(el.provision?.dirty).toEqual([]);
      // a new default with the old live value: the control is now dirty
      name.setAttribute("value", "Linus");
      name.value = "Grace";
      await settle();
      expect(el.provision?.dirty).toEqual(["name"]);
    });

    it("picks up controls rendered into the form", async () => {
      const el = mount();
      const extra = document.createElement("input");
      extra.name = "nickname";
      extra.required = true;
      el.querySelector("form")!.append(extra);
      await settle();
      expect(states(el)).toEqual(["is-invalid"]);
      expect(Object.keys(el.provision!.errors)).toEqual(["nickname"]);
    });
  });

  describe("validation", () => {
    it("sets `is-invalid` and maps each invalid name to its message", async () => {
      const el = mount();
      const email = control(el, "email");
      email.setCustomValidity("Use your work email");
      type(email, "ada@example.com");
      expect(states(el)).toEqual(["is-invalid"]);
      expect(el.provision?.errors).toEqual({ email: "Use your work email" });

      email.setCustomValidity("");
      type(email, "");
      expect(states(el)).toEqual(["is-dirty", "is-invalid"]);
      expect(Object.keys(el.provision!.errors)).toEqual(["email"]);
    });

    it("ignores controls barred from validation", () => {
      const el = mount(
        "",
        `<form><input name="code" required readonly></form>`,
      );
      expect(el.querySelector("input")!.validity.valid).toBe(false);
      expect(states(el)).toEqual([]);
      expect(el.provision?.errors).toEqual({});
    });

    it("never fires `invalid` itself", () => {
      const el = mount();
      const invalid = vi.fn();
      el.addEventListener("invalid", invalid, true);
      type(control(el, "email"), "");
      expect(states(el)).toContain("is-invalid");
      expect(invalid).not.toHaveBeenCalled();
    });
  });

  describe("submit", () => {
    it("sets `was-submitted` on submit and never prevents it", () => {
      const el = mount();
      const { seen, stop } = blockNavigation();
      el.querySelector("form")!.requestSubmit();
      stop();
      expect(seen).toHaveLength(1);
      expect(states(el)).toEqual(["was-submitted"]);
    });

    it("sets `was-submitted` on a submit blocked by validation", () => {
      const el = mount();
      const { seen, stop } = blockNavigation();
      type(control(el, "email"), "");
      el.querySelector("form")!.requestSubmit();
      stop();
      expect(seen).toHaveLength(0);
      expect(states(el)).toContain("was-submitted");
    });

    it("keeps `was-submitted` through a prevented reset", async () => {
      const el = mount();
      const form = el.querySelector("form")!;
      const { stop } = blockNavigation();
      form.requestSubmit();
      stop();
      // a later listener cancels it: the browser resets nothing
      form.addEventListener("reset", (e) => e.preventDefault());
      form.dispatchEvent(
        new Event("reset", { bubbles: true, cancelable: true }),
      );
      await settle();
      expect(states(el)).toEqual(["was-submitted"]);
    });

    it("recomputes once the browser has reset the controls", async () => {
      const el = mount();
      const form = el.querySelector("form")!;
      const name = control(el, "name");
      type(name, "Grace");
      // browser order: the `reset` event, then the controls reset
      form.dispatchEvent(
        new Event("reset", { bubbles: true, cancelable: true }),
      );
      name.value = name.defaultValue;
      await settle();
      expect(states(el)).toEqual([]);
    });

    it("does not carry `was-submitted` over to a replaced form", async () => {
      const el = mount();
      const { stop } = blockNavigation();
      el.querySelector("form")!.requestSubmit();
      stop();
      el.querySelector("form")!.replaceWith(document.createElement("form"));
      await settle();
      expect(states(el)).toEqual([]);
    });

    it("turns every state off when the form goes away", async () => {
      const el = mount();
      const { stop } = blockNavigation();
      type(control(el, "email"), "");
      el.querySelector("form")!.requestSubmit();
      stop();
      expect(states(el)).toEqual(["is-dirty", "is-invalid", "was-submitted"]);
      el.querySelector("form")!.remove();
      await settle();
      expect(states(el)).toEqual([]);
      expect(el.provision).toEqual({ dirty: [], errors: {} });
    });

    it("ignores another form's submit", () => {
      const el = mount("", `${FORM}<form id="search"></form>`);
      const { stop } = blockNavigation();
      el.querySelector<HTMLFormElement>("#search")!.requestSubmit();
      stop();
      expect(states(el)).toEqual([]);
    });

    it("clears `was-submitted` and the dirty fields on reset", async () => {
      const el = mount();
      const { stop } = blockNavigation();
      type(control(el, "name"), "Grace");
      el.querySelector("form")!.requestSubmit();
      stop();
      expect(states(el)).toEqual(["is-dirty", "was-submitted"]);
      el.querySelector("form")!.reset();
      await settle();
      expect(states(el)).toEqual([]);
      expect(el.provision?.dirty).toEqual([]);
    });
  });

  describe("commands", () => {
    it("--submit requests a submit, so validation and providers run", async () => {
      const el = mount();
      const requestSubmit = vi.spyOn(
        el.querySelector("form")!,
        "requestSubmit",
      );
      const { seen, stop } = blockNavigation();
      invokeCommand(el, "--submit");
      await settle();
      stop();
      expect(requestSubmit).toHaveBeenCalledOnce();
      expect(seen).toHaveLength(1);
      expect(states(el)).toEqual(["was-submitted"]);
    });

    it("--reset resets the form", async () => {
      const el = mount();
      type(control(el, "name"), "Grace");
      invokeCommand(el, "--reset");
      await settle();
      await settle();
      expect(control(el, "name").value).toBe("Ada");
      expect(states(el)).toEqual([]);
    });

    it("--validate reports validity without counting as a submit", async () => {
      const el = mount();
      type(control(el, "email"), "");
      const report = vi.spyOn(el.querySelector("form")!, "reportValidity");
      invokeCommand(el, "--validate");
      await settle();
      expect(report).toHaveBeenCalledOnce();
      expect(states(el)).toEqual(["is-dirty", "is-invalid"]);
    });

    it("warns when no form matches", async () => {
      KitLogger.level = 2;
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const el = mount("", "");
      invokeCommand(el, "--submit");
      await settle();
      expect(warn).toHaveBeenCalledOnce();
      expect(warn.mock.calls[0].join(" ")).toMatch(/no direct-child <form>.*form-ref/);
      expect(states(el)).toEqual([]);
      expect(el.provision).toEqual({ dirty: [], errors: {} });
      el.setAttribute("form-ref", "#nope");
      invokeCommand(el, "--submit");
      await settle();
      expect(warn.mock.calls[1].join(" ")).toMatch(/form-ref="#nope" matches no <form>/);
    });
  });

  describe("its form", () => {
    it("a deeper form is not its form", () => {
      const el = mount("", `<div>${FORM}</div>`);
      type(control(el, "name"), "Grace");
      expect(el.provision?.dirty).toEqual([]);
      expect(states(el)).toEqual([]);
    });

    it("form-ref names a form inside a provider", () => {
      const el = mount(
        'form-ref="#wrapped"',
        `<provider-fetch listen-for="submit">${FORM.replace("<form>", '<form id="wrapped">')}</provider-fetch>`,
      );
      type(control(el, "name"), "Grace");
      expect(el.provision?.dirty).toEqual(["name"]);
    });
  });

  describe("validation veto", () => {
    const submitEvent = (form: HTMLFormElement, submitter?: HTMLElement) => {
      const event = new SubmitEvent("submit", {
        bubbles: true,
        cancelable: true,
        submitter: submitter ?? null,
      });
      form.dispatchEvent(event);
      return event;
    };

    it("prevents a submit while the form is invalid (novalidate), not while valid", () => {
      const el = mount(
        "",
        `<form novalidate><input name="email" required><button formnovalidate></button></form>`,
      );
      const form = el.querySelector("form")!;
      expect(submitEvent(form).defaultPrevented).toBe(true);
      expect(states(el)).toContain("was-submitted");
      // `formnovalidate`: the author submits anyway
      expect(submitEvent(form, el.querySelector("button")!).defaultPrevented).toBe(false);
      control(el, "email").value = "a";
      expect(submitEvent(form).defaultPrevented).toBe(false);
    });

    // the provider's bubble listener runs after the veto, whichever wraps which
    it.each([
      [
        "provider > super-form > form",
        `<provider-fetch listen-for="submit" form-ref="#f"><super-form><form id="f" action="/api/x" method="post" novalidate><input name="a" required></form></super-form></provider-fetch>`,
      ],
      [
        "super-form > provider > form",
        `<super-form form-ref="#f"><provider-fetch listen-for="submit"><form id="f" action="/api/x" method="post" novalidate><input name="a" required></form></provider-fetch></super-form>`,
      ],
    ])("a provider sends nothing while invalid: %s", async (_, html) => {
      const fetchSpy = spyFetch({ status: 200, body: "{}" });
      const root = fixture<HTMLElement>(`<div>${html}</div>`);
      const form = root.querySelector("form")!;
      const { stop } = blockNavigation();
      submitEvent(form);
      await wait(5);
      expect(fetchSpy).not.toHaveBeenCalled();
      control(root, "a").value = "ok";
      const event = submitEvent(form);
      await wait(5);
      stop();
      expect(event.defaultPrevented).toBe(true);
      expect(fetchSpy).toHaveBeenCalledOnce();
    });
  });

  describe("form-ref", () => {
    it("tracks a form outside the element", async () => {
      const root = fixture<HTMLElement>(
        `<div>${FORM.replace("<form>", '<form id="outside">')}<super-form form-ref="#outside"></super-form></div>`,
      );
      const el = root.querySelector("super-form")!;
      type(control(root, "name"), "Grace");
      expect(el.provision?.dirty).toEqual(["name"]);

      invokeCommand(el, "--reset");
      await settle();
      await settle();
      expect(states(el)).toEqual([]);
    });

    it("finds an outside form added after connect on the next command", async () => {
      const root = fixture<HTMLElement>(
        `<div><super-form form-ref="#late"></super-form></div>`,
      );
      const el = root.querySelector("super-form")!;
      root.insertAdjacentHTML(
        "afterbegin",
        `<form id="late"><input name="a"></form>`,
      );
      const { seen, stop } = blockNavigation();
      invokeCommand(el, "--submit");
      await settle();
      stop();
      expect(seen).toHaveLength(1);
      expect(states(el)).toEqual(["was-submitted"]);
    });

    it("follows a `form-ref` change", async () => {
      const root = fixture<HTMLElement>(
        `<div><form id="a"><input name="a" required></form><form id="b"><input name="b"></form><super-form form-ref="#a"></super-form></div>`,
      );
      const el = root.querySelector("super-form")!;
      expect(states(el)).toEqual(["is-invalid"]);
      el.setAttribute("form-ref", "#b");
      await settle();
      expect(states(el)).toEqual([]);
      type(control(root, "a"), "");
      expect(states(el)).toEqual([]);
      type(control(root, "b"), "x");
      expect(el.provision?.dirty).toEqual(["b"]);
    });
  });

  it("keeps the provision object while the facts stay the same", () => {
    const el = mount();
    const before = el.provision;
    type(control(el, "name"), "Ada");
    expect(el.provision).toBe(before);
  });

  it("keeps tracking through a move", async () => {
    const el = mount();
    document.body.prepend(el);
    await settle();
    type(control(el, "name"), "Grace");
    expect(el.provision?.dirty).toEqual(["name"]);
  });

  it("stops listening once removed", async () => {
    const root = fixture<HTMLElement>(
      `<div><form id="outside"><input name="a"></form><super-form form-ref="#outside"></super-form></div>`,
    );
    const el = root.querySelector("super-form")!;
    el.remove();
    await settle();
    const { stop } = blockNavigation();
    root.querySelector("form")!.requestSubmit();
    stop();
    expect(states(el)).toEqual([]);
  });
});
