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

  it("reflects input value when enabled", async () => {
    const el = fixture<HTMLSuperInputElement>(
      `<super-input><input /></super-input>`,
    );
    el.reflectsValue = true;

    const input = el.querySelector("input") as HTMLInputElement;
    input.value = "hello";
    input.dispatchEvent(new Event("input"));
    await wait(0);
    expect(el).dom.to.equalTag(
      `<super-input current-value="hello" reflects-value></super-input>`,
    );
  });

  it("does not reflect value when reflectsValue is false", async () => {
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
    el.dispatchEvent(new CustomEvent("super-input-increment"));
    await wait(0);
    const input = el.querySelector("input") as HTMLInputElement;
    expect(input.value).toBe("3");
  });

  it("decrements input value on custom event", async () => {
    const el = fixture<HTMLSuperInputElement>(
      `<super-input><input value="10" step="3" /></super-input>`,
    );
    el.dispatchEvent(new CustomEvent("super-input-decrement"));
    await wait(0);
    const input = el.querySelector("input") as HTMLInputElement;
    expect(input.value).toBe("7");
  });

  it("uses default step of 1 when not specified", async () => {
    const el = fixture<HTMLSuperInputElement>(
      `<super-input><input value="5" /></super-input>`,
    );
    el.dispatchEvent(new CustomEvent("super-input-increment"));
    await wait(0);
    expect(el.querySelector("input")!.value).toBe("6");

    el.dispatchEvent(new CustomEvent("super-input-decrement"));
    await wait(0);
    expect(el.querySelector("input")!.value).toBe("5");
  });

  it("defaults to 0 when input has no value", async () => {
    const el = fixture<HTMLSuperInputElement>(
      `<super-input><input /></super-input>`,
    );
    el.dispatchEvent(new CustomEvent("super-input-increment"));
    await wait(0);
    expect(el.querySelector("input")!.value).toBe("1");
  });

  it("sets hasValue on keyup", async () => {
    const el = fixture<HTMLSuperInputElement>(
      `<super-input><input /></super-input>`,
    );
    const input = el.querySelector("input")!;
    input.value = "x";
    input.dispatchEvent(new Event("keyup", { bubbles: true }));
    await wait(0);
    expect(el.hasValue).toBe(true);
  });

  it("connects to the child input element", () => {
    const el = fixture<HTMLSuperInputElement>(
      `<super-input><input id="myinput" /></super-input>`,
    );
    expect(el.inputElement).toBe(el.querySelector("input"));
  });

  it("stops propagation of increment/decrement events", async () => {
    const parent = document.createElement("div");
    document.body.appendChild(parent);
    parent.innerHTML = `<super-input><input value="1" /></super-input>`;
    const el = parent.querySelector("super-input")!;

    const parentListener = vi.fn();
    parent.addEventListener("super-input-increment", parentListener);
    el.dispatchEvent(
      new CustomEvent("super-input-increment", { bubbles: true }),
    );
    await wait(0);
    expect(parentListener).not.toHaveBeenCalled();
  });
});
