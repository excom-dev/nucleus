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
import { click, flush, mountView } from "@excom/quark/support/tests/view-helpers";
import { FakeEventSource } from "./fake-event-source";

const text = (root: HTMLElement, sel: string) =>
  root.querySelector(sel)!.textContent;

describe("simple view", () => {
  beforeEach(() => {
    FakeEventSource.instances = [];
    vi.stubGlobal("EventSource", FakeEventSource);
  });
  afterEach(() => {
    document.body.innerHTML = "";
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("shows the connection state and the last quote", async () => {
    const { root } = await mountView(readDemo(import.meta.url, "simple"));
    const source = FakeEventSource.instances.at(-1)!;
    expect(source.url).toBe("/api/sse/prices");
    expect(text(root, "[bind-quote]")).toBe("Waiting…");
    expect(text(root, "[bind-state]")).toBe("Connecting…");

    source.open();
    await flush();
    expect(text(root, "[bind-state]")).toBe("Live");

    source.send(JSON.stringify({ symbol: "ACME", price: "101.50", change: "+0.4%" }));
    await flush();
    expect(text(root, "[bind-quote]")).toBe("ACME 101.50 (+0.4%)");

    source.fail(0);
    await flush();
    expect(text(root, "[bind-state]")).toBe("Stream ended, reconnecting…");
  });

  it("Pause closes the stream, Resume opens a new one", async () => {
    const { root } = await mountView(readDemo(import.meta.url, "simple"));
    FakeEventSource.instances[0].open();
    await flush();

    const [pause, resume] = root.querySelectorAll("button");
    click(pause);
    await flush();
    expect(FakeEventSource.instances[0].close).toHaveBeenCalled();
    expect(text(root, "[bind-state]")).toBe("Paused");

    click(resume);
    await flush();
    expect(FakeEventSource.instances).toHaveLength(2);
    expect(text(root, "[bind-state]")).toBe("Connecting…");
  });
});
