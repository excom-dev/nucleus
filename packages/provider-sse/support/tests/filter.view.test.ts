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

const URL = "http://localhost:3000/api/sse/prices";

describe("filter view", () => {
  beforeEach(() => {
    FakeEventSource.instances = [];
    vi.stubGlobal("EventSource", FakeEventSource);
  });
  afterEach(() => {
    document.body.innerHTML = "";
    vi.unstubAllGlobals();
  });

  it("streams the selected symbol and reopens when it changes", async () => {
    const { root } = await mountView(readDemo(import.meta.url, "filter"));
    const [first] = FakeEventSource.instances;
    // connecting sends no form: the URL starts on the first option
    expect(first.url).toBe("/api/sse/prices?symbol=ACME");
    first.send(JSON.stringify({ symbol: "ACME", price: "101.50" }));
    await flush();
    expect(root.querySelector("output")!.textContent).toBe("ACME 101.50");

    const select = root.querySelector("select")!;
    select.value = "GLOBEX";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    await flush();
    expect(first.close).toHaveBeenCalled();
    expect(FakeEventSource.instances.at(-1)!.url).toBe(`${URL}?symbol=GLOBEX`);
  });
});
