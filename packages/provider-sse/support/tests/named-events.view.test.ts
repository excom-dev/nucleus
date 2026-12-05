import "@excom/quark-sheet";
import "../../index";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  readDemo,
  vi,
} from "@excom/nucleus-test";
import { flush, mountView } from "@excom/quark/support/tests/view-helpers";
import { FakeEventSource } from "./fake-event-source";

describe("named-events view", () => {
  beforeEach(() => {
    FakeEventSource.instances = [];
    vi.stubGlobal("EventSource", FakeEventSource);
  });
  afterEach(() => {
    document.body.innerHTML = "";
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("shows the last named event and ignores unlisted ones", async () => {
    const { root } = await mountView(readDemo(import.meta.url, "named-events"));
    const source = FakeEventSource.instances.at(-1)!;
    const order = root.querySelector("[bind-order]")!;
    expect(source.url).toBe("/api/sse/orders");
    expect(order.textContent).toBe("Waiting for orders…");

    source.open();
    source.send(JSON.stringify({ id: 1000, item: "Kettle" }), "order-created");
    await flush();
    expect(order.textContent).toBe("order-created: #1000 Kettle");

    source.send(JSON.stringify({ id: 1000, item: "Kettle" }), "order-shipped");
    await flush();
    expect(order.textContent).toBe("order-shipped: #1000 Kettle");

    source.send(JSON.stringify({ id: 9, item: "x" }), "order-cancelled");
    await flush();
    expect(order.textContent).toBe("order-shipped: #1000 Kettle");
  });
});
