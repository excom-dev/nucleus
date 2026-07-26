import {
  afterEach,
  beforeEach,
  describe,
  expect,
  fixture,
  it,
  vi,
  wait,
} from "@excom-dev/heft-rig/profiles/default/config/test-utils";
import "../../index";

describe("dom-observer", () => {
  // Event listeners are attached at document level BEFORE any fixture is
  // created, so the initial `dom-observer-change` emitted synchronously
  // during connection is captured.
  let events: CustomEvent[];
  const listener = (e: Event) => events.push(e as CustomEvent);

  beforeEach(() => {
    events = [];
    document.addEventListener("dom-observer-change", listener);
  });

  afterEach(() => {
    document.removeEventListener("dom-observer-change", listener);
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("emits dom-observer-change once the target is resolved", async () => {
    const target = document.createElement("div");
    target.id = "watched";
    document.body.appendChild(target);

    const el = fixture<HTMLDomObserverElement>(
      `<dom-observer target-ref="#watched"></dom-observer>`,
    );

    await wait(0);
    expect(events.length).toBe(1);
    expect(events[0].detail.mutations).toEqual([]);
    expect(el.targetElement).toBe(target);
  });

  it("emits dom-observer-change on attribute mutations of the target", async () => {
    const target = document.createElement("div");
    target.id = "watched";
    document.body.appendChild(target);

    fixture<HTMLDomObserverElement>(
      `<dom-observer target-ref="#watched"></dom-observer>`,
    );
    await wait(0);
    events.length = 0;

    target.setAttribute("data-state", "active");
    await wait(0);

    expect(events.length).toBeGreaterThanOrEqual(1);
    const last = events[events.length - 1];
    expect(last.detail.mutations[0].type).toBe("attributes");
    expect(last.detail.mutations[0].attributeName).toBe("data-state");
  });

  it("emits dom-observer-change on childList mutations of the target", async () => {
    const target = document.createElement("ul");
    target.id = "watched";
    document.body.appendChild(target);

    fixture<HTMLDomObserverElement>(
      `<dom-observer target-ref="#watched"></dom-observer>`,
    );
    await wait(0);
    events.length = 0;

    target.appendChild(document.createElement("li"));
    await wait(0);

    const types = events.flatMap((e) =>
      (e.detail.mutations as MutationRecord[]).map((m) => m.type),
    );
    expect(types).toContain("childList");
  });

  it("waits for the target to appear before observing", async () => {
    const el = fixture<HTMLDomObserverElement>(
      `<dom-observer target-ref="#late"></dom-observer>`,
    );
    await wait(0);
    expect(events.length).toBe(0);
    expect(el.targetElement).toBeFalsy();

    const target = document.createElement("section");
    target.id = "late";
    document.body.appendChild(target);
    await wait(0);

    expect(el.targetElement).toBe(target);
    expect(events.length).toBe(1);
    expect(events[0].detail.mutations).toEqual([]);
  });

  it("observes a <template>'s .content fragment", async () => {
    const tpl = document.createElement("template");
    tpl.id = "rows";
    tpl.innerHTML = "<li>seed</li>";
    document.body.appendChild(tpl);

    fixture<HTMLDomObserverElement>(
      `<dom-observer target-ref="#rows"></dom-observer>`,
    );
    await wait(0);
    events.length = 0;

    // Mutating template.content must surface, even though `.content` is a
    // separate DocumentFragment outside the <template>'s descendant tree.
    const li = document.createElement("li");
    li.textContent = "added";
    tpl.content.appendChild(li);
    await wait(0);

    const types = events.flatMap((e) =>
      (e.detail.mutations as MutationRecord[]).map((m) => m.type),
    );
    expect(types).toContain("childList");
  });

  it("disconnects observers when disconnected", async () => {
    const target = document.createElement("div");
    target.id = "watched";
    document.body.appendChild(target);

    const el = fixture<HTMLDomObserverElement>(
      `<dom-observer target-ref="#watched"></dom-observer>`,
    );
    await wait(0);
    events.length = 0;

    el.remove();
    await wait(0);

    target.setAttribute("data-state", "after-disconnect");
    await wait(0);
    expect(events.length).toBe(0);
    expect(el.targetElement).toBeNull();
  });
});
