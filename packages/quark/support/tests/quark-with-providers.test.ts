import {
  afterEach,
  describe,
  expect,
  it,
  spyFetch,
  vi,
} from "@excom-dev/heft-rig/profiles/default/config/test-utils";
import "@excom-dev/provider-fetch";
import "@excom-dev/provider-localstorage";
import {
  createSheet,
  expectComplexity,
  flush,
  measureComplexity,
} from "./helpers";

const whenFetchSuccess = (el: Element) =>
  new Promise<void>((resolve) => {
    el.addEventListener("provider-fetch-success", () => resolve(), {
      once: true,
    });
  });

describe("Quark with providers", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("binds provider-fetch body fields via data()", async () => {
    spyFetch({
      status: 200,
      body: JSON.stringify({
        id: 1,
        title: "delectus aut autem",
        completed: false,
      }),
    });

    const { root, quark, register } = createSheet(
      `<provider-fetch api-url="/api/todos/1">
        <span bind-title></span>
      </provider-fetch>`,
      `provider-fetch[is-success] {
        $todo: data(&).body;
        [bind-title] { content: $todo.title; }
      }`,
    );
    const meter = measureComplexity(quark);
    register();
    const provider = root.querySelector("provider-fetch")!;
    await whenFetchSuccess(provider);
    await flush();
    const budget = meter.take();
    meter.stop();

    expect(root.querySelector("[bind-title]")?.textContent).toBe(
      "delectus aut autem",
    );
    expectComplexity(budget);
    quark.unregister();
  });

  it("iterates provider-fetch body into a list", async () => {
    spyFetch({
      status: 200,
      body: JSON.stringify([{ label: "one" }, { label: "two" }]),
    });

    const { root, quark, register } = createSheet(
      `<provider-fetch api-url="/api/items">
        <ul>
          <template><li bind-label></li></template>
        </ul>
      </provider-fetch>`,
      `provider-fetch[is-success] {
        $items: data(&).body;
        ul { content: iterate($items); }
        [bind-label] { content: item.label; }
      }`,
    );
    const meter = measureComplexity(quark);
    register();
    const provider = root.querySelector("provider-fetch")!;
    await whenFetchSuccess(provider);
    await flush();

    const items = [...root.querySelectorAll("ul > li")];
    expect(items).toHaveLength(2);

    for (const item of items) {
      item.dispatchEvent(
        new CustomEvent("element-rendered-self", { bubbles: true }),
      );
    }
    await flush();
    const budget = meter.take();
    meter.stop();

    expect(items.map((el) => el.textContent)).toEqual(["one", "two"]);
    expectComplexity(budget);
    quark.unregister();
  });

  it("updates bindings when provider-fetch re-provisions", async () => {
    let payload = { id: 1, title: "Hello", completed: false };
    spyFetch(() => ({
      status: 200,
      body: JSON.stringify(payload),
    }));

    const { root, quark, register } = createSheet(
      `<provider-fetch api-url="/api/todos/1">
        <span bind-title></span>
      </provider-fetch>`,
      `provider-fetch[is-success] {
        $todo: data(&).body;
        [bind-title] { content: $todo.title; }
      }`,
    );
    const meter = measureComplexity(quark);
    register();
    const provider = root.querySelector("provider-fetch")!;
    await whenFetchSuccess(provider);
    await flush();
    expect(root.querySelector("[bind-title]")?.textContent).toBe("Hello");

    payload = { id: 1, title: "Hello, world!", completed: false };
    const nextSuccess = whenFetchSuccess(provider);
    provider.dispatchEvent(new CustomEvent("provider-fetch-trigger"));
    await nextSuccess;
    await flush();
    const budget = meter.take();
    meter.stop();

    expect(root.querySelector("[bind-title]")?.textContent).toBe(
      "Hello, world!",
    );
    expectComplexity(budget);
    quark.unregister();
  });

  it("binds provider-localstorage via data()", async () => {
    localStorage.setItem("quark-pls-test", JSON.stringify({ msg: "stored" }));

    const { root, quark, register } = createSheet(
      `<provider-localstorage key-name="quark-pls-test">
        <span bind-msg></span>
      </provider-localstorage>`,
      `provider-localstorage[is-success] {
        $val: data(&);
        [bind-msg] { content: $val.msg; }
      }`,
    );
    const meter = measureComplexity(quark);
    register();
    await flush();
    const budget = meter.take();
    meter.stop();

    expect(root.querySelector("[bind-msg]")?.textContent).toBe("stored");
    expectComplexity(budget);
    quark.unregister();
  });
});
