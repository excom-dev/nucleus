import { Quark } from "../../index";
import {
  afterEach,
  describe,
  expect,
  fixture,
  it,
  spyFetch,
  vi,
  wait,
} from "@excom-dev/heft-rig/profiles/default/config/test-utils";
import "@excom-dev/provider-fetch";
import "@excom-dev/provider-localstorage";

/** Sheet + targets must share a parent (Quark host = sheetElement.parent). */
const mount = (bodyHtml: string, src: string) => {
  const root = fixture<HTMLElement>(
    `<section><div id="sheet"></div>${bodyHtml}</section>`,
  );
  const sheetElement = root.querySelector("#sheet") as HTMLElement;
  const quark = new Quark({ src });
  quark.register({ sheetElement });
  return { root, quark, sheetElement };
};

/** Quark queues rule runs + paints across a few macrotasks. */
const flush = async () => {
  await wait(0);
  await wait(0);
  await wait(0);
};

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

    const { root, quark } = mount(
      `<provider-fetch api-url="/api/todos/1">
        <span bind-title></span>
      </provider-fetch>`,
      `provider-fetch[is-success] {
        $todo: data(&).body;
        [bind-title] { content: $todo.title; }
      }`,
    );
    const provider = root.querySelector("provider-fetch")!;
    await whenFetchSuccess(provider);
    await flush();

    expect(root.querySelector("[bind-title]")?.textContent).toBe(
      "delectus aut autem",
    );
    quark.unregister();
  });

  it("iterates provider-fetch body into a list", async () => {
    spyFetch({
      status: 200,
      body: JSON.stringify([{ label: "one" }, { label: "two" }]),
    });

    const { root, quark } = mount(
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

    expect(items.map((el) => el.textContent)).toEqual(["one", "two"]);
    quark.unregister();
  });

  it("updates bindings when provider-fetch re-provisions", async () => {
    let payload = { id: 1, title: "Hello", completed: false };
    spyFetch(() => ({
      status: 200,
      body: JSON.stringify(payload),
    }));

    const { root, quark } = mount(
      `<provider-fetch api-url="/api/todos/1">
        <span bind-title></span>
      </provider-fetch>`,
      `provider-fetch[is-success] {
        $todo: data(&).body;
        [bind-title] { content: $todo.title; }
      }`,
    );
    const provider = root.querySelector("provider-fetch")!;
    await whenFetchSuccess(provider);
    await flush();
    expect(root.querySelector("[bind-title]")?.textContent).toBe("Hello");

    payload = { id: 1, title: "Hello, world!", completed: false };
    const nextSuccess = whenFetchSuccess(provider);
    provider.dispatchEvent(new CustomEvent("provider-fetch-trigger"));
    await nextSuccess;
    await flush();

    expect(root.querySelector("[bind-title]")?.textContent).toBe(
      "Hello, world!",
    );
    quark.unregister();
  });

  it("binds provider-localstorage via data()", async () => {
    localStorage.setItem("quark-pls-test", JSON.stringify({ msg: "stored" }));

    const { root, quark } = mount(
      `<provider-localstorage key-name="quark-pls-test">
        <span bind-msg></span>
      </provider-localstorage>`,
      `provider-localstorage[is-success] {
        $val: data(&);
        [bind-msg] { content: $val.msg; }
      }`,
    );
    await flush();

    expect(root.querySelector("[bind-msg]")?.textContent).toBe("stored");
    quark.unregister();
  });
});
