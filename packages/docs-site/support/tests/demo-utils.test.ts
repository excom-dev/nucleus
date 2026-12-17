import "@excom/quark";
import "@excom/provider-storage";
import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from "@excom/nucleus-test";
import {
  DEMO_FLAGS,
  DEMO_STORAGE_KEY,
  handFlagsOver,
  renderInTransition,
  seedDemoStorage,
} from "../../public/demo-utils";

afterEach(() => {
  document.body.innerHTML = "";
  localStorage.clear();
  delete (document as { startViewTransition?: unknown }).startViewTransition;
  vi.restoreAllMocks();
});

describe("seedDemoStorage", () => {
  it("writes a payload and sends --get to the providers of that key", () => {
    document.body.innerHTML = `
      <provider-storage key-name="${DEMO_STORAGE_KEY}"></provider-storage>
      <provider-storage key-name="other"></provider-storage>`;
    const [demo, other] = document.querySelectorAll("provider-storage");
    const keyNames: string[] = [];
    Object.defineProperty(demo, "keyName", {
      set: (v: string) => keyNames.push(v),
      get: () => DEMO_STORAGE_KEY,
    });
    const commands: Record<string, string[]> = { demo: [], other: [] };
    demo.addEventListener("command", (e) =>
      commands.demo.push((e as Event & { command: string }).command)
    );
    other.addEventListener("command", (e) =>
      commands.other.push((e as Event & { command: string }).command)
    );
    seedDemoStorage();
    expect(commands).toEqual({ demo: ["--get"], other: [] });
    // the old approach re-set key-name instead
    expect(keyNames).toEqual([]);
    expect(
      JSON.parse(localStorage.getItem(DEMO_STORAGE_KEY)!)
    ).toHaveProperty("seededAt");
  });

  it("makes a live provider re-read the written value", async () => {
    document.body.innerHTML = `<provider-storage key-name="${DEMO_STORAGE_KEY}"></provider-storage>`;
    const provider = document.querySelector("provider-storage") as Element & {
      provision: unknown;
    };
    expect(provider.provision ?? null).toBeNull();
    seedDemoStorage();
    await new Promise((r) => setTimeout(r, 0));
    expect(provider.provision).toHaveProperty("seededAt");
  });
});

describe("handFlagsOver", () => {
  it("writes $app-flags on the listening element", () => {
    document.body.innerHTML = "<div><button></button></div>";
    const owner = document.querySelector("div")!;
    owner.addEventListener("click", handFlagsOver);
    document.querySelector("button")!.click();
    expect(owner.quark.getPropertyValue("$app-flags")).toBe(DEMO_FLAGS);
  });
});

describe("renderInTransition", () => {
  const renderEvent = (thunk: () => unknown) =>
    new CustomEvent("include-content-render", {
      cancelable: true,
      detail: thunk,
    });

  it("runs the thunk inside a view transition and cancels the default", () => {
    const start = vi.fn((update: () => unknown) => update());
    Object.assign(document, { startViewTransition: start });
    const thunk = vi.fn();
    const event = renderEvent(thunk);
    renderInTransition(event);
    expect(event.defaultPrevented).toBe(true);
    expect(start).toHaveBeenCalledOnce();
    expect(thunk).toHaveBeenCalledOnce();
  });

  it("leaves the default render alone without the API", () => {
    const thunk = vi.fn();
    const event = renderEvent(thunk);
    renderInTransition(event);
    expect(event.defaultPrevented).toBe(false);
    expect(thunk).not.toHaveBeenCalled();
  });
});
