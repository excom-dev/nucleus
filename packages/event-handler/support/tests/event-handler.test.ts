import {
  afterEach,
  describe,
  expect,
  fixture,
  it,
  vi,
  wait,
} from "@excom/nucleus-test";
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

  it("fires the event when form-ref matches nothing", () => {
    const eventHandler = fixture<HTMLEventHandlerElement>(
      `<event-handler
        listen-for="my-event"
        fire-event="test-event"
        detail-foo="bar"
        form-ref="#no-such-form">
      </event-handler>`,
    );
    const cb = vi.fn();
    document.body.addEventListener("test-event", cb);
    expect(() =>
      eventHandler.dispatchEvent(new CustomEvent("my-event")),
    ).not.toThrow();
    expect(cb).toHaveBeenCalledTimes(1);
    // only the detail-* attributes, no form data
    expect(cb.mock.calls[0][0].detail).toEqual({ foo: "bar" });
  });

  it("fires the event when form-ref matches a non-form element", () => {
    const eventHandler = fixture<HTMLEventHandlerElement>(
      `<event-handler
        listen-for="my-event"
        fire-event="test-event"
        detail-foo="bar"
        form-ref="#not-a-form">
          <div id="not-a-form">
            <input name="detail.myProp" value="abc" type="text">
          </div>
      </event-handler>`,
    );
    const cb = vi.fn();
    document.body.addEventListener("test-event", cb);
    expect(() =>
      eventHandler.dispatchEvent(new CustomEvent("my-event")),
    ).not.toThrow();
    expect(cb).toHaveBeenCalledTimes(1);
    expect(cb.mock.calls[0][0].detail).toEqual({ foo: "bar" });
  });

  it("fires from the element itself when target-ref resolves nothing", () => {
    const eventHandler = fixture<HTMLEventHandlerElement>(
      `<event-handler
        listen-for="my-event"
        fire-event="test-event">
      </event-handler>`,
    );
    const cb = vi.fn();
    document.body.addEventListener("test-event", cb);

    eventHandler.dispatchEvent(new CustomEvent("my-event"));
    expect(cb).toHaveBeenCalledTimes(1);

    eventHandler.targetRef = "#does-not-exist";
    expect(() =>
      eventHandler.dispatchEvent(new CustomEvent("my-event")),
    ).not.toThrow();
    expect(cb).toHaveBeenCalledTimes(2);
    expect(cb.mock.calls[1][0].target).toBe(eventHandler);
  });

  it("does nothing without fire-event or command-name", () => {
    const eventHandler = fixture<HTMLEventHandlerElement>(
      `<event-handler listen-for="my-event" detail-foo="bar"></event-handler>`,
    );
    const cb = vi.fn();
    document.body.addEventListener("test-event", cb);
    expect(() =>
      eventHandler.dispatchEvent(new CustomEvent("my-event")),
    ).not.toThrow();
    expect(cb).not.toHaveBeenCalled();
  });

  it("invokes built-in command-names on the target through a proxy button", () => {
    const invoked: Array<{ command: string; target: Element }> = [];
    Object.defineProperty(HTMLButtonElement.prototype, "commandForElement", {
      configurable: true,
      writable: true,
      value: null,
    });
    vi.spyOn(HTMLButtonElement.prototype, "click").mockImplementation(
      function (this: any) {
        invoked.push({ command: this.command, target: this.commandForElement });
      },
    );
    try {
      fixture<HTMLDialogElement>(
        `<dialog id="command-target"></dialog>
         <event-handler
           listen-for="my-event"
           target-ref="#command-target"
           command-name="show-modal close">
         </event-handler>`,
      );
      const eventHandler = document.querySelector("event-handler")!;
      const dialog = document.querySelector("#command-target")!;
      eventHandler.dispatchEvent(new CustomEvent("my-event"));
      expect(invoked).toEqual([
        { command: "show-modal", target: dialog },
        { command: "close", target: dialog },
      ]);
      // the proxy button is removed again
      expect(document.querySelector("button")).toBeNull();
    } finally {
      delete (HTMLButtonElement.prototype as any).commandForElement;
    }
  });

  it("dispatches custom --commands at the target with itself as source", () => {
    fixture<HTMLDivElement>(
      `<div>
         <section id="command-custom"></section>
         <event-handler listen-for="my-event" target-ref="#command-custom" command-name="--open --close"></event-handler>
       </div>`,
    );
    const eventHandler = document.querySelector("event-handler")!;
    const section = document.querySelector("#command-custom")!;
    const seen: Array<[string, Element | null, boolean]> = [];
    section.addEventListener("command", (e: any) =>
      seen.push([e.command, e.source, e.bubbles]),
    );
    eventHandler.dispatchEvent(new CustomEvent("my-event"));
    expect(seen).toEqual([
      ["--open", eventHandler, false],
      ["--close", eventHandler, false],
    ]);
    expect(document.querySelector("button")).toBeNull();
  });

  it("fires several events with the same detail", () => {
    const eventHandler = fixture<HTMLEventHandlerElement>(
      `<event-handler
        listen-for="my-event"
        fire-event="first-event second-event"
        detail-foo="bar">
      </event-handler>`,
    );
    const seen: string[] = [];
    const cb = vi.fn((e: CustomEvent) => {
      seen.push(e.type);
      expect(e.detail).toEqual({ foo: "bar" });
    });
    document.body.addEventListener("first-event", cb);
    document.body.addEventListener("second-event", cb);
    eventHandler.dispatchEvent(new CustomEvent("my-event"));
    expect(seen).toEqual(["first-event", "second-event"]);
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
        listen-for="click lifecycle:connected lifecycle:disconnected"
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
});
