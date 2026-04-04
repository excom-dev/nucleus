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

describe("event-handler", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("handlers event properly", async () => {
    const eventHandler = fixture<HTMLEventHandlerElement>(
      `<p></p>
       <event-handler fire-event="test-event">
         <section></section>
         <aside></aside>
         <div></div>
       </event-handler>
       <span></span>`,
    );
    // fixture returns first element (p), grab event-handler as next sibling
    const p = eventHandler;
    const handler = p.nextElementSibling as HTMLEventHandlerElement;
    const cb = vi.fn((e) => {
      expect(e.type).toBe("test-event");
    });
    document.body.addEventListener("test-event", cb);
    handler.dispatchEvent(new Event("click"));
    expect(cb).toHaveBeenCalled();

    // replace click with custom event
    handler.listenFor = ["foo-custom-event"];
    handler.dispatchEvent(new Event("click"));
    expect(cb).toHaveBeenCalledTimes(1);
    handler.dispatchEvent(new CustomEvent("foo-custom-event"));
    expect(cb).toHaveBeenCalledTimes(2);

    // replace click with custom event
    handler.listenFor = ["bar-custom-event", "baz-custom-event"];
    handler.dispatchEvent(new Event("click"));
    expect(cb).toHaveBeenCalledTimes(2);
    handler.dispatchEvent(new CustomEvent("foo-custom-event"));
    expect(cb).toHaveBeenCalledTimes(2);
    handler.dispatchEvent(new CustomEvent("bar-custom-event"));
    expect(cb).toHaveBeenCalledTimes(3);
    handler.dispatchEvent(new CustomEvent("baz-custom-event"));
    expect(cb).toHaveBeenCalledTimes(4);

    // target previous
    document.body.removeEventListener("test-event", cb);
    p.addEventListener("test-event", cb);
    handler.targetRef = "p:has(+:scope)";
    handler.dispatchEvent(new CustomEvent("baz-custom-event"));
    expect(cb).toHaveBeenCalledTimes(5);

    // target span
    const spanTag = handler.nextElementSibling!;
    spanTag.addEventListener("test-event", cb);
    handler.targetRef = "span";
    handler.dispatchEvent(new CustomEvent("baz-custom-event"));
    expect(cb).toHaveBeenCalledTimes(6);

    // turn off bubbling
    spanTag.removeEventListener("test-event", cb);
    document.body.addEventListener("test-event", cb);
    handler.notBubbles = true;
    handler.dispatchEvent(new CustomEvent("baz-custom-event"));
    expect(cb).toHaveBeenCalledTimes(6);
    handler.notBubbles = false;

    // turn off cancelable
    handler.notCancelable = true;
    handler.dispatchEvent(new CustomEvent("baz-custom-event"));
    expect(cb).toHaveBeenCalledTimes(7);
    expect(cb.mock.calls[6][0].cancelable).toBe(false);
    handler.notCancelable = false;

    // turn off composed
    handler.notComposed = true;
    handler.dispatchEvent(new CustomEvent("baz-custom-event"));
    expect(cb).toHaveBeenCalledTimes(8);
    expect(cb.mock.calls[7][0].composed).toBe(false);
    handler.notComposed = false;

    // test keycode filter
    handler.listenFor = ["keydown"];
    handler.keycodeFilter = ["a", "b"];
    handler.dispatchEvent(new KeyboardEvent("keydown", { key: "a" }));
    expect(cb).toHaveBeenCalledTimes(9);
    handler.dispatchEvent(new KeyboardEvent("keydown", { key: "c" }));
    expect(cb).toHaveBeenCalledTimes(9);

    // test element filter
    handler.listenFor = ["foo-event"];
    handler.keycodeFilter = [];
    handler.selectorFilter = "section,aside";
    const section = handler.querySelector("section")!;
    const aside = handler.querySelector("aside")!;
    const div = handler.querySelector("div")!;
    section.dispatchEvent(new CustomEvent("foo-event", { bubbles: true }));
    expect(cb).toHaveBeenCalledTimes(10);
    aside.dispatchEvent(new CustomEvent("foo-event", { bubbles: true }));
    expect(cb).toHaveBeenCalledTimes(11);
    div.dispatchEvent(new CustomEvent("foo-event", { bubbles: true }));
    expect(cb).toHaveBeenCalledTimes(11);
    handler.selectorFilter = "";

    // prevents default and stops propagation
    handler.preventDefault = true;
    const event1 = new CustomEvent("foo-event", { bubbles: true });
    event1.preventDefault = vi.fn();
    event1.stopPropagation = vi.fn();
    handler.dispatchEvent(event1);
    expect(event1.preventDefault).toHaveBeenCalled();
    handler.stopPropagation = true;
    handler.dispatchEvent(event1);
    expect(event1.stopPropagation).toHaveBeenCalled();
    handler.stopPropagation = false;
    handler.preventDefault = false;

    // test vibrate
    handler.vibrateMs = 100;
    const vibrateSpy = vi.spyOn(navigator, "vibrate");
    handler.dispatchEvent(new CustomEvent("foo-event", { bubbles: true }));
    expect(vibrateSpy).toHaveBeenCalledWith(100);
    handler.vibrateMs = 0;
  });

  it("includes detail from attrs", () => {
    const eventHandler = fixture<HTMLEventHandlerElement>(
      `<event-handler
        listen-for="my-event"
        fire-event="test-event"
        detail-foo="bar"
        detail-baz="qux">
      </event-handler>`,
    );
    const cb = vi.fn((e) => {
      expect(e.type).toBe("test-event");
    });
    document.body.addEventListener("test-event", cb);

    eventHandler.dispatchEvent(new CustomEvent("my-event"));
    expect(cb).toHaveBeenCalledTimes(1);
    expect(cb.mock.calls[0][0].detail).toEqual({
      foo: "bar",
      baz: "qux",
    });
  });

  it("includes detail from form and attrs", () => {
    const eventHandler = fixture<HTMLEventHandlerElement>(
      `<event-handler
        listen-for="my-event"
        fire-event="test-event"
        detail-foo="bar"
        detail-baz="qux"
        form-ref="form">
          <form>
            <input name="detail.myProp" value="abc" type="text">
            <input name="detail.baz" value="nope" type="text">
            <input name="bubbles" type="checkbox">
          </form>
      </event-handler>`,
    );
    const cb = vi.fn((e) => {
      expect(e.type).toBe("test-event");
    });
    eventHandler.addEventListener("test-event", cb);
    eventHandler.dispatchEvent(new CustomEvent("my-event"));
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
       <event-handler
         mutate-target
         target-ref="#div-to-mutate"
         listen-for="my-event"
         attr-foo="bar"
         attr-baz="qux"
         form-ref="form">
           <form>
             <input name="my-attr" value="abc" type="text">
             <input name="baz" value="nope" type="text">
           </form>
       </event-handler>`,
    );
    const eventHandler = document.querySelector("event-handler")!;
    eventHandler.dispatchEvent(new CustomEvent("my-event"));
    wait(1);
    const div = document.querySelector("#div-to-mutate")!;
    expect(div.getAttribute("foo")).toBe("bar");
    expect(div.getAttribute("my-attr")).toBe("abc");
    expect(div.getAttribute("baz")).toBe("qux");
  });

  it("delays events", async () => {
    const eventHandler = fixture<HTMLEventHandlerElement>(
      `<event-handler
        listen-for="my-event"
        fire-event="test-event"
        delay-ms="100">
      </event-handler>`,
    );
    const cb = vi.fn((e) => {
      expect(e.type).toBe("test-event");
    });
    document.body.addEventListener("test-event", cb);

    eventHandler.dispatchEvent(new CustomEvent("my-event"));
    eventHandler.dispatchEvent(new CustomEvent("my-event"));
    eventHandler.dispatchEvent(new CustomEvent("my-event"));
    expect(cb).toHaveBeenCalledTimes(0);
    await wait(105);
    expect(cb).toHaveBeenCalledTimes(3);
  });

  it("debounces", async () => {
    const eventHandler = fixture<HTMLEventHandlerElement>(
      `<event-handler
        listen-for="my-event"
        fire-event="test-event"
        delay-ms="100"
        is-debounced>
      </event-handler>`,
    );
    const cb = vi.fn((e) => {
      expect(e.type).toBe("test-event");
    });
    document.body.addEventListener("test-event", cb);

    eventHandler.dispatchEvent(new CustomEvent("my-event"));
    eventHandler.dispatchEvent(new CustomEvent("my-event"));
    eventHandler.dispatchEvent(new CustomEvent("my-event"));
    expect(cb).toHaveBeenCalledTimes(0);
    await wait(105);
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it("handlers on configured lifecycles", async () => {
    const cb = vi.fn((e) => {
      expect(e.type).toBe("test-event");
    });
    document.body.addEventListener("test-event", cb);
    const eventHandler = fixture<HTMLEventHandlerElement>(
      `<event-handler
        listen-for="click"
        listen-for-lifecycle="connected disconnected"
        fire-event="test-event">
      </event-handler>`,
    );

    expect(cb).toHaveBeenCalledTimes(1);
    eventHandler.dispatchEvent(new Event("click"));
    expect(cb).toHaveBeenCalledTimes(2);
    eventHandler.addEventListener("test-event", cb);
    eventHandler.remove();
    await wait(0);
    expect(cb).toHaveBeenCalledTimes(3);
  });

  it("listens once", async () => {
    const eventHandler = fixture<HTMLEventHandlerElement>(
      `<event-handler
        listen-for="my-event"
        listen-once>
      </event-handler>`,
    );
    const cb = vi.fn((e) => {
      expect(e.type).toBe("test-event");
    });
    document.body.addEventListener("test-event", cb);
    eventHandler.dispatchEvent(new CustomEvent("my-event"));
    eventHandler.dispatchEvent(new CustomEvent("my-event"));
    expect(cb).toHaveBeenCalledTimes(1);
  });
});
