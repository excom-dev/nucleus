/**
 * Feature coverage for Quark. Each case asserts DOM correctness and a complexity
 * budget. Broken expected behavior is left failing (do not "fix" via source/test
 * hacks) so regressions stay visible.
 */
import { Quark } from "../../index";
import {
  afterEach,
  describe,
  expect,
  fixture,
  it,
  spyFetch,
  vi,
} from "@excom-dev/heft-rig/profiles/default/config/test-utils";
import {
  createSheet,
  expectComplexity,
  flush,
  measureComplexity,
} from "./helpers";

const bindIterateRows = async (root: ParentNode) => {
  await flush();
  const rows = [...root.querySelectorAll("ul > li")];
  for (const row of rows) {
    row.dispatchEvent(
      new CustomEvent("element-rendered-self", { bubbles: true }),
    );
  }
  await flush();
  return rows;
};

describe("Quark features", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  describe("content", () => {
    // BROKEN: `content: none` is a no-op today (`none` → null; content resolver
    // skips falsy results), so existing text is left in place.
    it.fails("clears text with content: none", async () => {
      const { root, quark, register } = createSheet(
        `<p>stale</p>`,
        `p { content: none; }`,
      );
      const meter = measureComplexity(quark);
      register();
      await flush();
      const budget = meter.take();
      meter.stop();

      expect(root.querySelector("p")?.textContent).toBe("");
      expectComplexity(budget);
      quark.unregister();
    });

    it("renders a DOM template via template(#id)", async () => {
      const { root, quark, register } = createSheet(
        `<article></article>
         <template id="article-tmpl"><p bind-body>from-template</p></template>`,
        `article {
          content: template("#article-tmpl");
        }`,
      );
      const meter = measureComplexity(quark);
      register();
      await flush();
      const budget = meter.take();
      meter.stop();

      expect(root.querySelector("article p")?.textContent).toBe(
        "from-template",
      );
      expectComplexity(budget);
      quark.unregister();
    });

    it("renders a fetched template via template(url)", async () => {
      spyFetch({
        status: 200,
        body: `<p bind-body>from-url</p>`,
        headers: new Headers({ "content-type": "text/html" }),
      });
      const { root, quark, register } = createSheet(
        `<article></article>`,
        `article {
          content: template("/tpls/article.html");
        }`,
      );
      const meter = measureComplexity(quark);
      register();
      await flush();
      const budget = meter.take();
      meter.stop();

      expect(root.querySelector("article p")?.textContent).toBe("from-url");
      expectComplexity(budget);
      quark.unregister();
    });

    it("injects markup via dangerousHtml()", async () => {
      const { root, quark, register } = createSheet(
        `<header></header>`,
        `header {
          content: dangerousHtml(getMyHTML());
        }`,
        { getMyHTML: () => "<strong bind-x>hi</strong>" },
      );
      const meter = measureComplexity(quark);
      register();
      await flush();
      const budget = meter.take();
      meter.stop();

      expect(root.querySelector("header strong")?.textContent).toBe("hi");
      expectComplexity(budget);
      quark.unregister();
    });

    // BROKEN: same `content: none` gap — closed state does not clear prior text.
    it.fails("toggles content from open state (details)", async () => {
      const { root, quark, register } = createSheet(
        `<details><p bind-status>idle</p></details>`,
        `details[open] [bind-status] { content: "opened"; }
         details:not([open]) [bind-status] { content: none; }`,
      );
      register();
      await flush();
      expect(root.querySelector("[bind-status]")?.textContent).toBe("");

      const meter = measureComplexity(quark);
      root.querySelector("details")!.setAttribute("open", "");
      await flush();
      expect(root.querySelector("[bind-status]")?.textContent).toBe("opened");

      root.querySelector("details")!.removeAttribute("open");
      await flush();
      const budget = meter.take();
      meter.stop();

      expect(root.querySelector("[bind-status]")?.textContent).toBe("");
      expectComplexity(budget);
      quark.unregister();
    });
  });

  describe("attributes and special fields", () => {
    it("sets boolean-ish empty attributes", async () => {
      const { root, quark, register } = createSheet(
        `<input />`,
        `input { autofocus: ""; }`,
      );
      const meter = measureComplexity(quark);
      register();
      await flush();
      const budget = meter.take();
      meter.stop();

      expect(root.querySelector("input")?.hasAttribute("autofocus")).toBe(true);
      expectComplexity(budget);
      quark.unregister();
    });

    it("applies dataset from an object", async () => {
      const { root, quark, register } = createSheet(
        `<span></span>`,
        `span {
          dataset: getMeta();
        }`,
        { getMeta: () => ({ userId: "42", role: "admin" }) },
      );
      const meter = measureComplexity(quark);
      register();
      await flush();
      const budget = meter.take();
      meter.stop();

      const span = root.querySelector("span")!;
      expect(span.getAttribute("data-user-id")).toBe("42");
      expect(span.getAttribute("data-role")).toBe("admin");
      expectComplexity(budget);
      quark.unregister();
    });

    it("applies ariaset from an object", async () => {
      const { root, quark, register } = createSheet(
        `<button type="button"></button>`,
        `button {
          ariaset: getAria();
        }`,
        { getAria: () => ({ label: "Save", pressed: "false" }) },
      );
      const meter = measureComplexity(quark);
      register();
      await flush();
      const budget = meter.take();
      meter.stop();

      const button = root.querySelector("button")!;
      expect(button.getAttribute("aria-label")).toBe("Save");
      expect(button.getAttribute("aria-pressed")).toBe("false");
      expectComplexity(budget);
      quark.unregister();
    });

    it("sets class from a string", async () => {
      const { root, quark, register } = createSheet(
        `<div></div>`,
        `div { class: "flavor-a"; }`,
      );
      const meter = measureComplexity(quark);
      register();
      await flush();
      const budget = meter.take();
      meter.stop();

      expect(root.querySelector("div")?.getAttribute("class")).toBe("flavor-a");
      expectComplexity(budget);
      quark.unregister();
    });
  });

  describe("variables and expressions", () => {
    it("reads nested object fields from a JS module value", async () => {
      const { root, quark, register } = createSheet(
        `<main><span bind-id></span></main>`,
        `main {
          $myObj: getMyObj();
          [bind-id] { content: $myObj.id; }
        }`,
        { getMyObj: () => ({ id: "abc-123" }) },
      );
      const meter = measureComplexity(quark);
      register();
      await flush();
      const budget = meter.take();
      meter.stop();

      expect(root.querySelector("[bind-id]")?.textContent).toBe("abc-123");
      expectComplexity(budget);
      quark.unregister();
    });

    it("concatenates simple string expressions", async () => {
      const { root, quark, register } = createSheet(
        `<output bind-label></output>`,
        `[bind-label] {
          content: "ID is " + getId();
        }`,
        { getId: () => "9" },
      );
      const meter = measureComplexity(quark);
      register();
      await flush();
      const budget = meter.take();
      meter.stop();

      expect(root.querySelector("[bind-label]")?.textContent).toBe("ID is 9");
      expectComplexity(budget);
      quark.unregister();
    });

    it("resolves ternary()", async () => {
      const { root, quark, register } = createSheet(
        `<span bind-label></span>`,
        `[bind-label] {
          content: ternary(true, "yes", "no");
        }`,
      );
      const meter = measureComplexity(quark);
      register();
      await flush();
      const budget = meter.take();
      meter.stop();

      expect(root.querySelector("[bind-label]")?.textContent).toBe("yes");
      expectComplexity(budget);
      quark.unregister();
    });

    it("reads attributes via attr()", async () => {
      const { root, quark, register } = createSheet(
        `<span bind-label data-src="from-attr"></span>`,
        `[bind-label] {
          content: attr("data-src");
        }`,
      );
      const meter = measureComplexity(quark);
      register();
      await flush();
      const budget = meter.take();
      meter.stop();

      expect(root.querySelector("[bind-label]")?.textContent).toBe("from-attr");
      expectComplexity(budget);
      quark.unregister();
    });

    it("resolves closest() to an ancestor element", async () => {
      const { root, quark, register } = createSheet(
        `<main data-section="alpha"><span bind-label></span></main>`,
        `[bind-label] {
          $host: closest("main");
          content: $host.getAttribute("data-section");
        }`,
      );
      const meter = measureComplexity(quark);
      register();
      await flush();
      const budget = meter.take();
      meter.stop();

      expect(root.querySelector("[bind-label]")?.textContent).toBe("alpha");
      expectComplexity(budget);
      quark.unregister();
    });

    it("uses reverse() on an array before iterate", async () => {
      const root = fixture<HTMLElement>(`<section>
        <div id="sheet"></div>
        <data-provider is-success>
          <ul>
            <template><li bind-label></li></template>
          </ul>
        </data-provider>
      </section>`);
      const provider = root.querySelector("data-provider") as HTMLElement & {
        data?: string[];
      };
      provider.data = ["a", "b", "c"];

      const quark = new Quark({
        src: `data-provider[is-success] {
          $items: reverse(data(&));
          ul { content: iterate($items); }
          [bind-label] { content: item; }
        }`,
      });
      const meter = measureComplexity(quark);
      quark.register({
        sheetElement: root.querySelector("#sheet") as HTMLElement,
      });
      const rows = await bindIterateRows(root);
      const budget = meter.take();
      meter.stop();

      expect(rows.map((el) => el.textContent)).toEqual(["c", "b", "a"]);
      expectComplexity(budget);
      quark.unregister();
    });

    it("uses find() to pick a record from an array", async () => {
      const root = fixture<HTMLElement>(`<section>
        <div id="sheet"></div>
        <data-provider is-success>
          <span bind-label></span>
        </data-provider>
      </section>`);
      const provider = root.querySelector("data-provider") as HTMLElement & {
        data?: { id: string; label: string }[];
      };
      provider.data = [
        { id: "1", label: "one" },
        { id: "2", label: "two" },
      ];

      const quark = new Quark({
        src: `data-provider[is-success] {
          $match: find(data(&), "id", "2");
          [bind-label] { content: $match.label; }
        }`,
      });
      const meter = measureComplexity(quark);
      quark.register({
        sheetElement: root.querySelector("#sheet") as HTMLElement,
      });
      await flush();
      const budget = meter.take();
      meter.stop();

      expect(root.querySelector("[bind-label]")?.textContent).toBe("two");
      expectComplexity(budget);
      quark.unregister();
    });
  });

  describe("data()", () => {
    it("reads data via an explicit ancestor selector", async () => {
      const root = fixture<HTMLElement>(`<section>
        <div id="sheet"></div>
        <data-provider is-success>
          <div>
            <span bind-title></span>
          </div>
        </data-provider>
      </section>`);
      const provider = root.querySelector("data-provider") as HTMLElement & {
        data?: { title: string };
      };
      provider.data = { title: "explicit" };

      const quark = new Quark({
        src: `[bind-title] {
          $todo: data("data-provider[is-success]");
          content: $todo.title;
        }`,
      });
      const meter = measureComplexity(quark);
      quark.register({
        sheetElement: root.querySelector("#sheet") as HTMLElement,
      });
      await flush();
      const budget = meter.take();
      meter.stop();

      expect(root.querySelector("[bind-title]")?.textContent).toBe("explicit");
      expectComplexity(budget);
      quark.unregister();
    });
  });

  describe("iterate", () => {
    it("iterates a plain object (index=key, item=value)", async () => {
      const root = fixture<HTMLElement>(`<section>
        <div id="sheet"></div>
        <data-provider is-success>
          <ul>
            <template><li bind-label></li></template>
          </ul>
        </data-provider>
      </section>`);
      const provider = root.querySelector("data-provider") as HTMLElement & {
        data?: Record<string, string>;
      };
      provider.data = { a: "alpha", b: "beta" };

      const quark = new Quark({
        src: `data-provider[is-success] {
          $map: data(&);
          ul { content: iterate($map); }
          [bind-label] { content: index + "=" + item; }
        }`,
      });
      const meter = measureComplexity(quark);
      quark.register({
        sheetElement: root.querySelector("#sheet") as HTMLElement,
      });
      const rows = await bindIterateRows(root);
      const budget = meter.take();
      meter.stop();

      expect(rows.map((el) => el.textContent).sort()).toEqual([
        "a=alpha",
        "b=beta",
      ]);
      expectComplexity(budget);
      quark.unregister();
    });

    it("binds both index and item for array rows", async () => {
      const root = fixture<HTMLElement>(`<section>
        <div id="sheet"></div>
        <data-provider is-success>
          <ul>
            <template><li bind-label></li></template>
          </ul>
        </data-provider>
      </section>`);
      const provider = root.querySelector("data-provider") as HTMLElement & {
        data?: { id: string }[];
      };
      provider.data = [{ id: "x" }, { id: "y" }];

      const quark = new Quark({
        src: `data-provider[is-success] {
          $items: data(&);
          ul { content: iterate($items); }
          [bind-label] { content: "Index: " + index + ". ID: " + item.id; }
        }`,
      });
      const meter = measureComplexity(quark);
      quark.register({
        sheetElement: root.querySelector("#sheet") as HTMLElement,
      });
      const rows = await bindIterateRows(root);
      const budget = meter.take();
      meter.stop();

      expect(rows.map((el) => el.textContent)).toEqual([
        "Index: 0. ID: x",
        "Index: 1. ID: y",
      ]);
      expectComplexity(budget);
      quark.unregister();
    });

    it("clears iterated children when the list becomes empty", async () => {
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
      provider.data = [{ label: "one" }];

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
      await bindIterateRows(root);
      expect(root.querySelectorAll("ul > li")).toHaveLength(1);

      const meter = measureComplexity(quark);
      provider.data = [];
      provider.dispatchEvent(
        new CustomEvent("nucleus-provision", { bubbles: true }),
      );
      await flush();
      const budget = meter.take();
      meter.stop();

      expect(root.querySelectorAll("ul > li")).toHaveLength(0);
      expect(root.querySelector("ul > template")).toBeTruthy();
      expectComplexity(budget);
      quark.unregister();
    });

    it("reuses rows across provisions when a key property is provided", async () => {
      const root = fixture<HTMLElement>(`<section>
        <div id="sheet"></div>
        <data-provider is-success>
          <ul>
            <template><li bind-label></li></template>
          </ul>
        </data-provider>
      </section>`);
      const provider = root.querySelector("data-provider") as HTMLElement & {
        data?: { id: string; label: string }[];
      };
      provider.data = [
        { id: "1", label: "one" },
        { id: "2", label: "two" },
      ];

      const quark = new Quark({
        src: `data-provider[is-success] {
          $items: data(&);
          ul { content: iterate($items, ":scope > template", "id"); }
          [bind-label] { content: item.label; }
        }`,
      });
      quark.register({
        sheetElement: root.querySelector("#sheet") as HTMLElement,
      });
      const firstRows = await bindIterateRows(root);
      expect(firstRows.map((el) => el.textContent)).toEqual(["one", "two"]);

      const meter = measureComplexity(quark);
      provider.data = [
        { id: "2", label: "two!" },
        { id: "1", label: "one!" },
      ];
      provider.dispatchEvent(
        new CustomEvent("nucleus-provision", { bubbles: true }),
      );
      await flush();
      const secondRows = [...root.querySelectorAll("ul > li")];
      for (const row of secondRows) {
        row.dispatchEvent(
          new CustomEvent("element-rendered-self", { bubbles: true }),
        );
      }
      await flush();
      const budget = meter.take();
      meter.stop();

      // Same DOM nodes reused (keyed), content updated / reordered.
      expect(secondRows).toHaveLength(2);
      expect(secondRows[0]).toBe(firstRows[1]);
      expect(secondRows[1]).toBe(firstRows[0]);
      expect(secondRows.map((el) => el.textContent)).toEqual(["two!", "one!"]);
      expectComplexity(budget);
      quark.unregister();
    });
  });

  describe("listeners", () => {
    it("invokes multiple comma-separated on-click handlers", async () => {
      const first = vi.fn();
      const second = vi.fn();
      const { root, quark, register } = createSheet(
        `<button type="button" id="target"></button>`,
        `#target {
          on-click: first, second;
        }`,
        { first, second },
      );
      const meter = measureComplexity(quark);
      register();
      await flush();
      const budget = meter.take();
      meter.stop();

      (root.querySelector("#target") as HTMLButtonElement).click();
      expect(first).toHaveBeenCalledTimes(1);
      expect(second).toHaveBeenCalledTimes(1);
      expectComplexity(budget);
      quark.unregister();
    });

    it("wires preventDefault via on-click", async () => {
      const { root, quark, register } = createSheet(
        `<a id="link" href="/nope">go</a>`,
        `#link {
          on-click: preventDefault;
        }`,
      );
      const meter = measureComplexity(quark);
      register();
      await flush();
      const budget = meter.take();
      meter.stop();

      const link = root.querySelector("#link") as HTMLAnchorElement;
      const event = new MouseEvent("click", {
        bubbles: true,
        cancelable: true,
      });
      link.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(true);
      expectComplexity(budget);
      quark.unregister();
    });

    it("wires stopPropagation via on-click", async () => {
      const parentHandler = vi.fn();
      const { root, quark, register } = createSheet(
        `<div id="parent"><button type="button" id="child">x</button></div>`,
        `#child {
          on-click: stopPropagation;
        }`,
      );
      root.querySelector("#parent")!.addEventListener("click", parentHandler);
      const meter = measureComplexity(quark);
      register();
      await flush();
      const budget = meter.take();
      meter.stop();

      (root.querySelector("#child") as HTMLButtonElement).click();
      expect(parentHandler).not.toHaveBeenCalled();
      expectComplexity(budget);
      quark.unregister();
    });

    it("removes a listener with off- when the matching rule applies", async () => {
      const handleClick = vi.fn();
      const { root, quark, register } = createSheet(
        `<button type="button" id="target" data-mode="on"></button>`,
        `#target[data-mode="on"] {
          on-click: handleClick;
        }
        #target[data-mode="off"] {
          off-click: handleClick;
        }`,
        { handleClick },
      );
      register();
      await flush();

      const button = root.querySelector("#target") as HTMLButtonElement;
      button.click();
      expect(handleClick).toHaveBeenCalledTimes(1);

      const meter = measureComplexity(quark);
      button.setAttribute("data-mode", "off");
      await flush();
      handleClick.mockClear();
      button.click();
      const budget = meter.take();
      meter.stop();

      expect(handleClick).not.toHaveBeenCalled();
      expectComplexity(budget);
      quark.unregister();
    });
  });

  describe("selectors and nesting", () => {
    it("applies autofocus only while dialog is open", async () => {
      const { root, quark, register } = createSheet(
        `<dialog><input /></dialog>`,
        `dialog[open] input { autofocus: ""; }
         dialog:not([open]) input { autofocus: none; }`,
      );
      register();
      await flush();
      expect(root.querySelector("input")?.hasAttribute("autofocus")).toBe(
        false,
      );

      const meter = measureComplexity(quark);
      root.querySelector("dialog")!.setAttribute("open", "");
      await flush();
      expect(root.querySelector("input")?.hasAttribute("autofocus")).toBe(true);

      root.querySelector("dialog")!.removeAttribute("open");
      await flush();
      const budget = meter.take();
      meter.stop();

      expect(root.querySelector("input")?.hasAttribute("autofocus")).toBe(
        false,
      );
      expectComplexity(budget);
      quark.unregister();
    });

    it("inherits a parent variable through nested rules", async () => {
      const { root, quark, register } = createSheet(
        `<main><section><span bind-msg></span></section></main>`,
        `main {
          $msg: "nested-ok";
          section {
            [bind-msg] { content: $msg; }
          }
        }`,
      );
      const meter = measureComplexity(quark);
      register();
      await flush();
      const budget = meter.take();
      meter.stop();

      expect(root.querySelector("[bind-msg]")?.textContent).toBe("nested-ok");
      expectComplexity(budget);
      quark.unregister();
    });

    it("targets by id", async () => {
      const { root, quark, register } = createSheet(
        `<p id="only">x</p>`,
        `#only { content: "by-id"; }`,
      );
      const meter = measureComplexity(quark);
      register();
      await flush();
      const budget = meter.take();
      meter.stop();

      expect(root.querySelector("#only")?.textContent).toBe("by-id");
      expectComplexity(budget);
      quark.unregister();
    });
  });

  describe("lifecycle", () => {
    it("stops reacting after unregister", async () => {
      const { root, quark, register } = createSheet(
        `<details><p bind-status></p></details>`,
        `details[open] [bind-status] { content: "opened"; }`,
      );
      register();
      await flush();
      quark.unregister();

      const meter = measureComplexity(quark);
      root.querySelector("details")!.setAttribute("open", "");
      await flush();
      const budget = meter.take();
      meter.stop();

      expect(root.querySelector("[bind-status]")?.textContent).toBe("");
      expectComplexity(budget);
    });

    it("supports two sheets on the same host", async () => {
      const root = fixture<HTMLElement>(`<section>
        <div id="sheet-a"></div>
        <div id="sheet-b"></div>
        <span bind-a></span>
        <span bind-b></span>
      </section>`);
      const a = new Quark({
        src: `[bind-a] { content: "A"; }`,
      });
      const b = new Quark({
        src: `[bind-b] { content: "B"; }`,
      });
      const meterA = measureComplexity(a);
      const meterB = measureComplexity(b);
      a.register({
        sheetElement: root.querySelector("#sheet-a") as HTMLElement,
      });
      b.register({
        sheetElement: root.querySelector("#sheet-b") as HTMLElement,
      });
      await flush();
      const budgetA = meterA.take();
      const budgetB = meterB.take();
      meterA.stop();
      meterB.stop();

      expect(root.querySelector("[bind-a]")?.textContent).toBe("A");
      expect(root.querySelector("[bind-b]")?.textContent).toBe("B");
      expectComplexity(budgetA);
      expectComplexity(budgetB);
      a.unregister();
      b.unregister();
    });
  });
});
