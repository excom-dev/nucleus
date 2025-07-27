// @vitest-environment happy-dom
import { describe, it, expect, vi, afterEach } from "vitest";
import "./define";
import { wait } from "../../common";

if (!navigator.vibrate) {
  // @ts-ignore
  navigator.vibrate = () => {};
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
    });
    document.body.addEventListener("test-event", cb);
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
    const event1 = new CustomEvent("foo-event", { bubbles: true });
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

  it("includes detail from attrs", () => {
    document.body.innerHTML = `
        <event-trigger
          trigger-on="my-event"
          trigger-emits="test-event"
          detail-foo="bar"
          detail-baz="qux">
        </event-trigger>
    `;
    const eventTrigger = document.querySelector("event-trigger")!;
    const cb = vi.fn((e) => {
      expect(e.type).toBe("test-event");
    });
    document.body.addEventListener("test-event", cb);

    eventTrigger.dispatchEvent(new CustomEvent("my-event"));
    expect(cb).toHaveBeenCalledTimes(1);
    expect(cb.mock.calls[0][0].detail).toEqual({
      foo: "bar",
      baz: "qux",
    });
  });

  it("includes detail from form and attrs", () => {
    document.body.innerHTML = `
        <event-trigger
          trigger-on="my-event"
          trigger-emits="test-event"
          detail-foo="bar"
          detail-baz="qux"
          form-ref="form">
            <form>
              <input name="detail.myProp" value="abc" type="text">
              <input name="detail.baz" value="nope" type="text">
              <input name="bubbles" type="checkbox">
            </form>
        </event-trigger>
    `;
    const eventTrigger = document.querySelector("event-trigger")!;
    const cb = vi.fn((e) => {
      expect(e.type).toBe("test-event");
    });
    eventTrigger.addEventListener("test-event", cb);
    eventTrigger.dispatchEvent(new CustomEvent("my-event"));
    expect(cb).toHaveBeenCalledTimes(1);
    expect(cb.mock.calls[0][0].bubbles).toBe(false);
    expect(cb.mock.calls[0][0].detail).toEqual({
      foo: "bar",
      myProp: "abc",
      baz: "qux",
    });
  });

  it("mutates target from attrs and form", () => {
    document.body.innerHTML = `
        <div id="div-to-mutate"></div>
        <event-trigger
          mutate-target
          target-ref="#div-to-mutate"
          trigger-on="my-event"
          attr-foo="bar"
          attr-baz="qux"
          form-ref="form">
            <form>
              <input name="my-attr" value="abc" type="text">
              <input name="baz" value="nope" type="text">
            </form>
        </event-trigger>
    `;
    const eventTrigger = document.querySelector("event-trigger")!;
    eventTrigger.dispatchEvent(new CustomEvent("my-event"));
    wait(1);
    const div = document.querySelector("#div-to-mutate")!;
    expect(div.getAttribute("foo")).toBe("bar");
    expect(div.getAttribute("my-attr")).toBe("abc");
    expect(div.getAttribute("baz")).toBe("qux");
  });

  it("delays events", async () => {
    document.body.innerHTML = `
        <event-trigger
          trigger-on="my-event"
          trigger-emits="test-event"
          delay-ms="100">
        </event-trigger>
    `;
    const eventTrigger = document.querySelector("event-trigger")!;
    const cb = vi.fn((e) => {
      expect(e.type).toBe("test-event");
    });
    document.body.addEventListener("test-event", cb);

    eventTrigger.dispatchEvent(new CustomEvent("my-event"));
    eventTrigger.dispatchEvent(new CustomEvent("my-event"));
    eventTrigger.dispatchEvent(new CustomEvent("my-event"));
    expect(cb).toHaveBeenCalledTimes(0);
    await wait(105)
    expect(cb).toHaveBeenCalledTimes(3);
  })

  it("debounces", async () => {
    document.body.innerHTML = `
        <event-trigger
          trigger-on="my-event"
          trigger-emits="test-event"
          delay-ms="100"
          is-debounced>
        </event-trigger>
    `;
    const eventTrigger = document.querySelector("event-trigger")!;
    const cb = vi.fn((e) => {
      expect(e.type).toBe("test-event");
    });
    document.body.addEventListener("test-event", cb);

    eventTrigger.dispatchEvent(new CustomEvent("my-event"));
    eventTrigger.dispatchEvent(new CustomEvent("my-event"));
    eventTrigger.dispatchEvent(new CustomEvent("my-event"));
    expect(cb).toHaveBeenCalledTimes(0);
    await wait(105);
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it("triggers on configured lifecycles", () => {
    const cb = vi.fn((e) => {
      expect(e.type).toBe("test-event");
    });
    document.body.addEventListener("test-event", cb);
    document.body.innerHTML = `
        <event-trigger
          trigger-on="click"
          trigger-on-lifecycles="connected disconnected"
          trigger-emits="test-event">
        </event-trigger>
    `;

    expect(cb).toHaveBeenCalledTimes(1);
    const eventTrigger = document.querySelector("event-trigger")!;
    eventTrigger.dispatchEvent(new Event("click"));
    expect(cb).toHaveBeenCalledTimes(2);
    eventTrigger.addEventListener("test-event", cb);
    console.log("going to remove")
    eventTrigger.remove();
    expect(cb).toHaveBeenCalledTimes(3);
  });

});
