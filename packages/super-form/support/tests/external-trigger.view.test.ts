import "@excom/quark-sheet";
import "../../index";
import { invokeCommand } from "@excom/neutron";
import { afterEach, describe, expect, it, readDemo } from "@excom/nucleus-test";
import {
  expectComplexity,
  flush,
  measureComplexity,
  mountView,
} from "@excom/quark/support/tests/view-helpers";

const errorText = (root: Element, name: string) =>
  root.querySelector(`[bind-error="${name}"]`)!.textContent;

// The sign-up request is `provider-fetch`'s: these assert super-form's facts only
describe("external-trigger view", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("shows inline errors after an outside submit and clears them on reset", async () => {
    const { root, quark } = await mountView(
      readDemo(import.meta.url, "external-trigger"),
    );
    const superForm = root.querySelector<HTMLSuperFormElement>("super-form")!;
    const button = (verb: string) =>
      root.querySelector<HTMLButtonElement>(`button[command="${verb}"]`)!;
    expect(button("--submit").getAttribute("commandfor")).toBe(superForm.id);
    // happy-dom has no validation messages: give the email one
    root
      .querySelector<HTMLInputElement>('input[name="email"]')!
      .setCustomValidity("Enter your email");

    // happy-dom has no Command API: dispatch what the buttons would have
    invokeCommand(superForm, "--validate", button("--validate"));
    await flush();
    expect(superForm.hasAttribute("was-submitted")).toBe(false);
    expect(errorText(root, "email")).toBe("");

    const meter = measureComplexity(quark!);
    invokeCommand(superForm, "--submit", button("--submit"));
    await flush();
    const budget = meter.take();
    meter.stop();
    expect(superForm.hasAttribute("was-submitted")).toBe(true);
    expect(errorText(root, "email")).toBe("Enter your email");
    expect(Object.keys(superForm.provision!.errors)).toEqual(["email", "age"]);
    expectComplexity(budget);

    invokeCommand(superForm, "--reset", button("--reset"));
    await flush();
    expect(superForm.hasAttribute("was-submitted")).toBe(false);
    expect(errorText(root, "email")).toBe("");
  });
});
