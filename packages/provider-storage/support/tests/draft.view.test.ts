import "@excom/quark-sheet";
import "../../index";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  readDemo,
} from "@excom/nucleus-test";
import {
  click,
  flush,
  mountView,
} from "@excom/quark/support/tests/view-helpers";

const KEY = "demo-draft";

describe("draft view", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    document.body.innerHTML = "";
    localStorage.clear();
  });

  it("restores a saved draft on mount", async () => {
    localStorage.setItem(KEY, JSON.stringify({ note: "from last visit" }));
    const { root } = await mountView(readDemo(import.meta.url, "draft"));
    await flush();
    expect(root.querySelector("textarea")!.value).toBe("from last visit");
  });

  it("Save stores the form, Clear removes it", async () => {
    const { root } = await mountView(readDemo(import.meta.url, "draft"));
    const textarea = root.querySelector("textarea")!;
    const [save, clear] = root.querySelectorAll("button");
    textarea.value = "buy milk";

    click(save);
    await flush();
    expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual({
      note: "buy milk",
    });
    expect(textarea.value).toBe("buy milk");

    click(clear);
    await flush();
    expect(localStorage.getItem(KEY)).toBe(null);
    expect(textarea.value).toBe("");
  });
});
