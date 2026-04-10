import {
  afterEach,
  describe,
  expect,
  fixture,
  it,
  vi,
  wait,
} from "@excom-dev/heft-rig/profiles/default/config/test-utils";
import "../../index";

describe("super-input", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("[auto-label] creates new id if necessary", async () => {
    const el = fixture<HTMLSuperInputElement>(
      `<super-input auto-label>
        <input />
        <label></label>
      </super-input>`,
    );
    const input = el.querySelector("input") as HTMLInputElement;
    const label = el.querySelector("label") as HTMLLabelElement;
    expect(input.id).toMatch(/super-input-/);
    expect(input.id).toBe(label.htmlFor);
  });

  it("1. [auto-label] takes existing id if provided", async () => {
    const el = fixture<HTMLSuperInputElement>(
      `<super-input auto-label>
        <input id="my-input" />
        <label for="will-be-replaced"></label>
      </super-input>`,
    );
    expect(el).dom.to.equalTag(
      `<super-input auto-label>
        <input id="my-input" />
        <label for="my-input"></label>
      </super-input>`,
    );
  });

  it("2. [auto-label] takes existing id if provided", async () => {
    const el = fixture<HTMLSuperInputElement>(
      `<super-input auto-label>
        <input />
        <label for="my-input"></label>
      </super-input>`,
    );
    expect(el).dom.to.equalTag(
      `<super-input auto-label>
        <input id="my-input" />
        <label for="my-input"></label>
      </super-input>`,
    );
  });

  it("reflects input value when enabled", async () => {
    const el = fixture<HTMLSuperInputElement>(
      `<super-input reflect-value><input /></super-input>`,
    );
    const input = el.querySelector("input") as HTMLInputElement;
    input.value = "hello";
    input.dispatchEvent(new Event("input"));
    await wait(0);
    expect(el).dom.to.equalTag(
      `<super-input reflect-value current-value="hello"></super-input>`,
    );
  });

  it("does not reflect value when reflectValue is false", async () => {
    const el = fixture<HTMLSuperInputElement>(
      `<super-input><input /></super-input>`,
    );
    const input = el.querySelector("input") as HTMLInputElement;
    input.value = "hello";
    input.dispatchEvent(new Event("input"));
    await wait(0);
    expect(el).dom.to.equalTag(`<super-input></super-input>`);
  });

  it("increments input value on custom event", async () => {
    const el = fixture<HTMLSuperInputElement>(
      `<super-input><input value="1" step="2" /></super-input>`,
    );
    el.dispatchEvent(new CustomEvent("super-input-stepup"));
    await wait(0);
    const input = el.querySelector("input") as HTMLInputElement;
    expect(input.value).toBe("3");
  });

  it("decrements input value on custom event", async () => {
    const el = fixture<HTMLSuperInputElement>(
      `<super-input><input value="10" step="3" /></super-input>`,
    );
    el.dispatchEvent(new CustomEvent("super-input-stepdown"));
    await wait(0);
    const input = el.querySelector("input") as HTMLInputElement;
    expect(input.value).toBe("7");
  });

  it("uses default step of 1 when not specified", async () => {
    const el = fixture<HTMLSuperInputElement>(
      `<super-input><input value="5" /></super-input>`,
    );
    const input = el.querySelector("input") as HTMLInputElement;
    el.dispatchEvent(new CustomEvent("super-input-stepup"));
    await wait(0);
    expect(input.value).toBe("6");

    el.dispatchEvent(new CustomEvent("super-input-stepdown"));
    await wait(0);
    expect(input.value).toBe("5");
  });

  it("defaults to 0 when input has no value", async () => {
    const el = fixture<HTMLSuperInputElement>(
      `<super-input><input /></super-input>`,
    );
    el.dispatchEvent(new CustomEvent("super-input-stepup"));
    await wait(0);
    expect(el.querySelector("input")!.value).toBe("1");
  });

  it("stops propagation of stepup/stepdown events", async () => {
    const parent = document.createElement("div");
    document.body.appendChild(parent);
    parent.innerHTML = `<super-input><input value="1" /></super-input>`;
    const el = parent.querySelector("super-input")!;

    const parentListener = vi.fn();
    parent.addEventListener("super-input-stepup", parentListener);
    el.dispatchEvent(new CustomEvent("super-input-stepup", { bubbles: true }));
    await wait(0);
    expect(parentListener).not.toHaveBeenCalled();
  });

  it("formats input value configured in [text-format] and reflects that formatted value", async () => {
    const el = fixture<HTMLSuperInputElement>(
      `<super-input text-format="xx-xx-xxxx" reflect-value><input value="1234567890" /></super-input>`,
    );
    const input = el.querySelector("input")!;
    expect(input.value).toBe("12-34-5678");
    expect(el.currentValue).toBe("12-34-5678");
    el.textFormat = "xxxx-xxxx-xxxx";
    expect(input.value).toBe("1234-5678");
    expect(el.currentValue).toBe("1234-5678");
    input.value = "1234567890";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    expect(input.value).toBe("1234-5678-90");
    expect(el.currentValue).toBe("1234-5678-90");
    el.textFormat = null;
    expect(input.value).toBe("1234567890");
    expect(el.currentValue).toBe("1234567890");
    input.dispatchEvent(new Event("input", { bubbles: true }));
    expect(input.value).toBe("1234567890");
    expect(el.currentValue).toBe("1234567890");
    input.value = "";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    expect(input.value).toBe("");
    expect(el.currentValue).toBe(null);
  });

  it("adds and removes event listeners when needed", async () => {
    const el = fixture<HTMLSuperInputElement>(
      `<super-input><input /></super-input>`,
    );
    const input = el._inputElement;
    el.reflectValue = true;
    expect(input).toMatchListeners({ input: 1 });
    el.textFormat = "x-x"
    expect(input).toMatchListeners({ input: 1 });
    el.invalidMessage = "Invalid";
    expect(input).toMatchListeners({ input: 1, invalid: 1, keydown: 1 });
    el.reflectValue = false;
    expect(input).toMatchListeners({ input: 1, invalid: 1, keydown: 1 });
    el.textFormat = null;
    expect(input).toMatchListeners({ invalid: 1, keydown: 1 });
    el.invalidMessage = "test"
    expect(input).toMatchListeners({ invalid: 1, keydown: 1 })
    el.invalidMessage = null;
    expect(input).toMatchListeners({});
  });
});
