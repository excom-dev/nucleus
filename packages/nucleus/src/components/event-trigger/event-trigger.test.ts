// @vitest-environment happy-dom
import { describe, it, expect, vi, afterEach } from "vitest";
import "./define";

if (!navigator.vibrate) {
    // @ts-ignore
    navigator.vibrate = () => {}
}

describe("event-trigger", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });
  it("triggers event properly", async () => {
    document.body.innerHTML = `
        <p></p>
        <event-trigger trigger-emits="test-event">
            <section></section>
            <aside></aside>
            <div></div>
        </event-trigger>
        <span></span>
    `;
    const eventTrigger = document.querySelector("event-trigger")!;
    const cb = vi.fn((e) => {
      expect(e.type).toBe("test-event");
    })
    document.body.addEventListener("test-event", cb)
    eventTrigger.dispatchEvent(new Event("click"));
    expect(cb).toHaveBeenCalled();

    // replace click with custom event
    eventTrigger.triggerOn = ["foo-custom-event"];
    eventTrigger.dispatchEvent(new Event("click"));
    expect(cb).toHaveBeenCalledTimes(1);
    eventTrigger.dispatchEvent(new CustomEvent("foo-custom-event"));
    expect(cb).toHaveBeenCalledTimes(2);

    // replace click with custom event
    eventTrigger.triggerOn = ["bar-custom-event", "baz-custom-event"];
    eventTrigger.dispatchEvent(new Event("click"));
    expect(cb).toHaveBeenCalledTimes(2);
    eventTrigger.dispatchEvent(new CustomEvent("foo-custom-event"));
    expect(cb).toHaveBeenCalledTimes(2);
    eventTrigger.dispatchEvent(new CustomEvent("bar-custom-event"));
    expect(cb).toHaveBeenCalledTimes(3);
    eventTrigger.dispatchEvent(new CustomEvent("baz-custom-event"));
    expect(cb).toHaveBeenCalledTimes(4);

    // target previous
    const pTag = document.querySelector("p")!;
    document.body.removeEventListener("test-event", cb);
    pTag.addEventListener("test-event", cb);
    eventTrigger.targetRef = "p";
    eventTrigger.selectorScope = "body";
    eventTrigger.dispatchEvent(new CustomEvent("baz-custom-event"));
    expect(cb).toHaveBeenCalledTimes(5);
    eventTrigger.selectorScope = null;

    // target span
    const spanTag = document.querySelector("span")!;
    spanTag.addEventListener("test-event", cb);
    eventTrigger.targetRef = "span";
    eventTrigger.dispatchEvent(new CustomEvent("baz-custom-event"));
    expect(cb).toHaveBeenCalledTimes(6);

    // turn off bubbling
    spanTag.removeEventListener("test-event", cb);
    document.body.addEventListener("test-event", cb);
    eventTrigger.notBubbles = true;
    eventTrigger.dispatchEvent(new CustomEvent("baz-custom-event"));
    expect(cb).toHaveBeenCalledTimes(6);
    eventTrigger.notBubbles = false;

    // turn off cancelable
    eventTrigger.notCancelable = true;
    eventTrigger.dispatchEvent(new CustomEvent("baz-custom-event"));
    expect(cb).toHaveBeenCalledTimes(7);
    expect(cb.mock.calls[6][0].cancelable).toBe(false);
    eventTrigger.notCancelable = false;

    // turn off composed
    eventTrigger.notComposed = true;
    eventTrigger.dispatchEvent(new CustomEvent("baz-custom-event"));
    expect(cb).toHaveBeenCalledTimes(8);
    expect(cb.mock.calls[7][0].composed).toBe(false);
    eventTrigger.notComposed = false;

    // test keycode filter
    eventTrigger.triggerOn = ["keydown"];
    eventTrigger.keycodeFilter = ["a", "b"];
    eventTrigger.dispatchEvent(new KeyboardEvent("keydown", { key: "a" }));
    expect(cb).toHaveBeenCalledTimes(9);
    eventTrigger.dispatchEvent(new KeyboardEvent("keydown", { key: "c" }));
    expect(cb).toHaveBeenCalledTimes(9);

    // test element filter
    eventTrigger.triggerOn = ["foo-event"];
    eventTrigger.keycodeFilter = [];
    eventTrigger.selectorFilter = ["section", "aside"];
    const section = eventTrigger.querySelector("section")!;
    const aside = eventTrigger.querySelector("aside")!;
    const div = eventTrigger.querySelector("div")!;
    section.dispatchEvent(new CustomEvent("foo-event", { bubbles: true }));
    expect(cb).toHaveBeenCalledTimes(10);
    aside.dispatchEvent(new CustomEvent("foo-event", { bubbles: true }));
    expect(cb).toHaveBeenCalledTimes(11);
    div.dispatchEvent(new CustomEvent("foo-event", { bubbles: true }));
    expect(cb).toHaveBeenCalledTimes(11);
    eventTrigger.selectorFilter = [];

    // prevents default and stops propagation
    eventTrigger.preventDefault = true;
    const event1 = new CustomEvent("foo-event", { bubbles: true })
    event1.preventDefault = vi.fn();
    event1.stopPropagation = vi.fn();
    eventTrigger.dispatchEvent(event1);
    expect(event1.preventDefault).toHaveBeenCalled();
    eventTrigger.stopPropagation = true;
    eventTrigger.dispatchEvent(event1);
    expect(event1.stopPropagation).toHaveBeenCalled();
    eventTrigger.stopPropagation = false;
    eventTrigger.preventDefault = false;
    
    // test vibrate
    eventTrigger.vibrateMs = 100;
    const vibrateSpy = vi.spyOn(navigator, "vibrate");
    eventTrigger.dispatchEvent(new CustomEvent("foo-event", { bubbles: true }));
    expect(vibrateSpy).toHaveBeenCalledWith(100);
    eventTrigger.vibrateMs = 0;
  });
});
