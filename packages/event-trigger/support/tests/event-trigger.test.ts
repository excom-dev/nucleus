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

if (!navigator.vibrate) {
  // @ts-ignore shim
  navigator.vibrate = () => {};
}

describe("event-trigger", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("triggers event properly", async () => {
    const eventTrigger = fixture<HTMLEventTriggerElement>(
      `<p></p>
       <event-trigger trigger-emits="test-event">
         <section></section>
         <aside></aside>
         <div></div>
       </event-trigger>
       <span></span>`,
    );
    // fixture returns first element (p), grab event-trigger as next sibling
    const p = eventTrigger;
    const trigger = p.nextElementSibling as HTMLEventTriggerElement;
    const cb = vi.fn((e) => {
      expect(e.type).toBe("test-event");
    });
    document.body.addEventListener("test-event", cb);
    trigger.dispatchEvent(new Event("click"));
    expect(cb).toHaveBeenCalled();

    // replace click with custom event
    trigger.triggerOn = ["foo-custom-event"];
    trigger.dispatchEvent(new Event("click"));
    expect(cb).toHaveBeenCalledTimes(1);
    trigger.dispatchEvent(new CustomEvent("foo-custom-event"));
    expect(cb).toHaveBeenCalledTimes(2);

    // replace click with custom event
    trigger.triggerOn = ["bar-custom-event", "baz-custom-event"];
    trigger.dispatchEvent(new Event("click"));
    expect(cb).toHaveBeenCalledTimes(2);
    trigger.dispatchEvent(new CustomEvent("foo-custom-event"));
    expect(cb).toHaveBeenCalledTimes(2);
    trigger.dispatchEvent(new CustomEvent("bar-custom-event"));
    expect(cb).toHaveBeenCalledTimes(3);
    trigger.dispatchEvent(new CustomEvent("baz-custom-event"));
    expect(cb).toHaveBeenCalledTimes(4);

    // target previous
    document.body.removeEventListener("test-event", cb);
    p.addEventListener("test-event", cb);
    trigger.targetRef = "p:has(+:scope)";
    trigger.dispatchEvent(new CustomEvent("baz-custom-event"));
    expect(cb).toHaveBeenCalledTimes(5);

    // target span
    const spanTag = trigger.nextElementSibling!;
    spanTag.addEventListener("test-event", cb);
    trigger.targetRef = "span";
    trigger.dispatchEvent(new CustomEvent("baz-custom-event"));
    expect(cb).toHaveBeenCalledTimes(6);

    // turn off bubbling
    spanTag.removeEventListener("test-event", cb);
    document.body.addEventListener("test-event", cb);
    trigger.notBubbles = true;
    trigger.dispatchEvent(new CustomEvent("baz-custom-event"));
    expect(cb).toHaveBeenCalledTimes(6);
    trigger.notBubbles = false;

    // turn off cancelable
    trigger.notCancelable = true;
    trigger.dispatchEvent(new CustomEvent("baz-custom-event"));
    expect(cb).toHaveBeenCalledTimes(7);
    expect(cb.mock.calls[6][0].cancelable).toBe(false);
    trigger.notCancelable = false;

    // turn off composed
    trigger.notComposed = true;
    trigger.dispatchEvent(new CustomEvent("baz-custom-event"));
    expect(cb).toHaveBeenCalledTimes(8);
    expect(cb.mock.calls[7][0].composed).toBe(false);
    trigger.notComposed = false;

    // test keycode filter
    trigger.triggerOn = ["keydown"];
    trigger.keycodeFilter = ["a", "b"];
    trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "a" }));
    expect(cb).toHaveBeenCalledTimes(9);
    trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "c" }));
    expect(cb).toHaveBeenCalledTimes(9);

    // test element filter
    trigger.triggerOn = ["foo-event"];
    trigger.keycodeFilter = [];
    trigger.selectorFilter = "section,aside";
    const section = trigger.querySelector("section")!;
    const aside = trigger.querySelector("aside")!;
    const div = trigger.querySelector("div")!;
    section.dispatchEvent(new CustomEvent("foo-event", { bubbles: true }));
    expect(cb).toHaveBeenCalledTimes(10);
    aside.dispatchEvent(new CustomEvent("foo-event", { bubbles: true }));
    expect(cb).toHaveBeenCalledTimes(11);
    div.dispatchEvent(new CustomEvent("foo-event", { bubbles: true }));
    expect(cb).toHaveBeenCalledTimes(11);
    trigger.selectorFilter = "";

    // prevents default and stops propagation
    trigger.preventDefault = true;
    const event1 = new CustomEvent("foo-event", { bubbles: true });
    event1.preventDefault = vi.fn();
    event1.stopPropagation = vi.fn();
    trigger.dispatchEvent(event1);
    expect(event1.preventDefault).toHaveBeenCalled();
    trigger.stopPropagation = true;
    trigger.dispatchEvent(event1);
    expect(event1.stopPropagation).toHaveBeenCalled();
    trigger.stopPropagation = false;
    trigger.preventDefault = false;

    // test vibrate
    trigger.vibrateMs = 100;
    const vibrateSpy = vi.spyOn(navigator, "vibrate");
    trigger.dispatchEvent(new CustomEvent("foo-event", { bubbles: true }));
    expect(vibrateSpy).toHaveBeenCalledWith(100);
    trigger.vibrateMs = 0;
  });

  it("includes detail from attrs", () => {
    const eventTrigger = fixture<HTMLEventTriggerElement>(
      `<event-trigger
        trigger-on="my-event"
        trigger-emits="test-event"
        detail-foo="bar"
        detail-baz="qux">
      </event-trigger>`,
    );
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
    const eventTrigger = fixture<HTMLEventTriggerElement>(
      `<event-trigger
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
      </event-trigger>`,
    );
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
    fixture<HTMLDivElement>(
      `<div id="div-to-mutate"></div>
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
       </event-trigger>`,
    );
    const eventTrigger = document.querySelector("event-trigger")!;
    eventTrigger.dispatchEvent(new CustomEvent("my-event"));
    wait(1);
    const div = document.querySelector("#div-to-mutate")!;
    expect(div.getAttribute("foo")).toBe("bar");
    expect(div.getAttribute("my-attr")).toBe("abc");
    expect(div.getAttribute("baz")).toBe("qux");
  });

  it("delays events", async () => {
    const eventTrigger = fixture<HTMLEventTriggerElement>(
      `<event-trigger
        trigger-on="my-event"
        trigger-emits="test-event"
        delay-ms="100">
      </event-trigger>`,
    );
    const cb = vi.fn((e) => {
      expect(e.type).toBe("test-event");
    });
    document.body.addEventListener("test-event", cb);

    eventTrigger.dispatchEvent(new CustomEvent("my-event"));
    eventTrigger.dispatchEvent(new CustomEvent("my-event"));
    eventTrigger.dispatchEvent(new CustomEvent("my-event"));
    expect(cb).toHaveBeenCalledTimes(0);
    await wait(105);
    expect(cb).toHaveBeenCalledTimes(3);
  });

  it("debounces", async () => {
    const eventTrigger = fixture<HTMLEventTriggerElement>(
      `<event-trigger
        trigger-on="my-event"
        trigger-emits="test-event"
        delay-ms="100"
        is-debounced>
      </event-trigger>`,
    );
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

  it("triggers on configured lifecycles", async () => {
    const cb = vi.fn((e) => {
      expect(e.type).toBe("test-event");
    });
    document.body.addEventListener("test-event", cb);
    const eventTrigger = fixture<HTMLEventTriggerElement>(
      `<event-trigger
        trigger-on="click"
        trigger-on-lifecycle="connected disconnected"
        trigger-emits="test-event">
      </event-trigger>`,
    );

    expect(cb).toHaveBeenCalledTimes(1);
    eventTrigger.dispatchEvent(new Event("click"));
    expect(cb).toHaveBeenCalledTimes(2);
    eventTrigger.addEventListener("test-event", cb);
    eventTrigger.remove();
    await wait(0);
    expect(cb).toHaveBeenCalledTimes(3);
  });
});
