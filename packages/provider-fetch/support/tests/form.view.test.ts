import "@excom/quark-sheet";
import "../../index";
import {
  afterEach,
  describe,
  expect,
  it,
  readDemo,
  spyFetch,
  vi,
  waitForEvent,
} from "@excom/nucleus-test";
import { flush, mountView } from "@excom/quark/support/tests/view-helpers";

describe("form view", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("posts the form as JSON and renders the answer", async () => {
    const fetchSpy = spyFetch({
      status: 200,
      body: JSON.stringify({ json: { title: "Buy milk" } }),
    });
    const { root } = await mountView(readDemo(import.meta.url, "form"));
    const provider = root.querySelector("provider-fetch")!;
    const form = root.querySelector("form")!;
    expect(fetchSpy).not.toHaveBeenCalled();
    await waitForEvent(provider, "provider-fetch-success", () => {
      form.requestSubmit();
    });
    await flush();
    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://localhost:3000/api/echo");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({ title: "Buy milk" });
    expect(root.querySelector("output")?.textContent).toBe("Saved: Buy milk");
  });
});
