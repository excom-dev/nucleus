import { Quark } from "../../index";
import { deref, minifyQuark, stringToHash } from "../../src/utils";
import {
  afterEach,
  describe,
  expect,
  fixture,
  it,
  vi,
  wait,
} from "@excom-dev/heft-rig/profiles/default/config/test-utils";

/** Sheet + targets must share a parent (Quark host = sheetElement.parent). */
const mount = (
  bodyHtml: string,
  src: string,
  modules?: Record<string, unknown>,
) => {
  const root = fixture<HTMLElement>(
    `<section><div id="sheet"></div>${bodyHtml}</section>`,
  );
  const sheetElement = root.querySelector("#sheet") as HTMLElement;
  const quark = new Quark({ src });
  quark.register({
    sheetElement,
    ...(modules ? { modules: { dfault: modules } } : {}),
  });
  return { root, quark, sheetElement };
};

/** Quark queues rule runs + paints across a few macrotasks. */
const flush = async () => {
  await wait(0);
  await wait(0);
  await wait(0);
};

describe("quark utils", () => {
  it("hashes strings deterministically", () => {
    expect(stringToHash("abc")).toBe(stringToHash("abc"));
    expect(stringToHash("abc")).not.toBe(stringToHash("abcd"));
  });

  it("minifies by removing comments", () => {
    const input = "/* comment */\n.foo { color: red; }\n// line";
    const result = minifyQuark(input);
    expect(result).toContain(".foo { color: red; }");
    expect(result).not.toMatch(/\/\*/);
    expect(result).not.toMatch(/\/\//);
  });

  it("dereferences values and WeakRefs", () => {
    const el = document.createElement("div");
    const ref = new WeakRef(el);
    expect(deref(el)).toBe(el);
    expect(deref(ref)).toBe(el);
  });
});

describe("happy-dom querySelectorAll shim", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("matches ancestors outside the query root (browser semantics)", () => {
    const root = fixture<HTMLElement>(`<div id="outer">
      <div id="subject"><div id="inner"></div></div>
    </div>`);
    const subject = root.querySelector("#subject")!;
    expect(subject.querySelectorAll("#outer #inner")).toHaveLength(1);
    expect(subject.querySelector("#outer #inner")?.id).toBe("inner");
  });

  it("resolves :scope via a temporary marker on the query root", () => {
    const root = fixture<HTMLElement>(
      `<div id="subject"><span class="child"></span></div>`,
    );
    const subject = root.querySelector("#subject")!;
    expect(subject.querySelectorAll(":scope > .child")).toHaveLength(1);
    expect(subject.querySelector(":scope > .child")?.className).toBe("child");
  });
});

describe("Quark", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("mutates matching elements on register", async () => {
    const { root, quark } = mount(
      `<main data-test="abc"><span></span></main>`,
      `main[data-test="abc"] span { data-test: "def"; }`,
    );
    await flush();
    expect(root.querySelector("span")?.getAttribute("data-test")).toBe("def");
    quark.unregister();
  });

  it("mutates elements rendered after register", async () => {
    const { root, quark } = mount(``, `span { data-name: "my-span"; }`);
    await flush();

    const span = document.createElement("span");
    root.appendChild(span);
    span.dispatchEvent(
      new CustomEvent("element-rendered-self", { bubbles: true }),
    );
    await flush();

    expect(span.getAttribute("data-name")).toBe("my-span");
    quark.unregister();
  });

  it("removes an attribute with none", async () => {
    const { root, quark } = mount(
      `<span data-name="stale"></span>`,
      `span { data-name: none; }`,
    );
    await flush();
    expect(root.querySelector("span")?.hasAttribute("data-name")).toBe(false);
    quark.unregister();
  });

  it("sets text content from a string", async () => {
    const { root, quark } = mount(`<p></p>`, `p { content: "hello"; }`);
    await flush();
    expect(root.querySelector("p")?.textContent).toBe("hello");
    quark.unregister();
  });

  it("passes nested variables into child content", async () => {
    const { root, quark } = mount(
      `<main><span bind-msg></span></main>`,
      `main {
        $msg: "hi";
        [bind-msg] { content: $msg; }
      }`,
    );
    await flush();
    expect(root.querySelector("[bind-msg]")?.textContent).toBe("hi");
    quark.unregister();
  });

  it("calls registered module functions for attributes and listeners", async () => {
    const handleClick = vi.fn();
    const { root, quark } = mount(
      `<button type="button" id="target"></button>`,
      `#target {
        data-label: getLabel();
        on-click: handleClick;
      }`,
      {
        getLabel: () => "from-js",
        handleClick,
      },
    );
    await flush();

    const button = root.querySelector("#target") as HTMLButtonElement;
    expect(button.getAttribute("data-label")).toBe("from-js");
    button.click();
    expect(handleClick).toHaveBeenCalledTimes(1);
    quark.unregister();
  });

  it("reads .data via data() and updates on nucleus-provision", async () => {
    const root = fixture<HTMLElement>(`<section>
      <div id="sheet"></div>
      <data-provider is-success>
        <span bind-title></span>
      </data-provider>
    </section>`);
    const provider = root.querySelector("data-provider") as HTMLElement & {
      data?: { title: string };
    };
    provider.data = { title: "Hello" };

    const quark = new Quark({
      src: `data-provider[is-success] {
        $todo: data(&);
        [bind-title] { content: $todo.title; }
      }`,
    });
    quark.register({
      sheetElement: root.querySelector("#sheet") as HTMLElement,
    });
    await flush();
    expect(root.querySelector("[bind-title]")?.textContent).toBe("Hello");

    provider.data = { title: "Hello, world!" };
    provider.dispatchEvent(
      new CustomEvent("nucleus-provision", { bubbles: true }),
    );
    await flush();
    expect(root.querySelector("[bind-title]")?.textContent).toBe(
      "Hello, world!",
    );
    quark.unregister();
  });

  it("iterates an array into a template", async () => {
    const root = fixture<HTMLElement>(`<section>
      <div id="sheet"></div>
      <data-provider is-success>
        <ul>
          <template><li bind-label></li></template>
        </ul>
      </data-provider>
    </section>`);
    const provider = root.querySelector("data-provider") as HTMLElement & {
      data?: { label: string }[];
    };
    provider.data = [{ label: "one" }, { label: "two" }];

    const quark = new Quark({
      src: `data-provider[is-success] {
        $items: data(&);
        ul { content: iterate($items); }
        [bind-label] { content: item.label; }
      }`,
    });
    quark.register({
      sheetElement: root.querySelector("#sheet") as HTMLElement,
    });
    await flush();

    const items = [...root.querySelectorAll("ul > li")];
    expect(items).toHaveLength(2);

    // First iterate paint emits `element-rendered-children` on the loop host;
    // bind item content from `element-rendered-self` on each row.
    for (const item of items) {
      item.dispatchEvent(
        new CustomEvent("element-rendered-self", { bubbles: true }),
      );
    }
    await flush();

    expect(items.map((el) => el.textContent)).toEqual(["one", "two"]);
    quark.unregister();
  });

  it("re-runs when a watched attribute changes", async () => {
    const root = fixture<HTMLElement>(
      `<section><div id="sheet"></div><details><p></p></details></section>`,
    );
    const quark = new Quark({
      src: `details[open] p { content: "opened"; }`,
    });
    // Spy before register so MutationObserver closes over the wrapper.
    const spy = vi.spyOn(quark, "queueRunRules");
    quark.register({
      sheetElement: root.querySelector("#sheet") as HTMLElement,
    });
    await flush();
    spy.mockClear();

    const details = root.querySelector("details")!;
    details.setAttribute("open", "");
    await wait(0);
    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({ attribute: "open", element: details }),
    );

    await flush();
    expect(root.querySelector("p")?.textContent).toBe("opened");
    quark.unregister();
  });
});
