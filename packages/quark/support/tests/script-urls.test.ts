/**
 * Script URLs from data (`javascript:`, `vbscript:`, `data:text/html`)
 * are never written to a loading / navigating attribute.
 */
import { QuarkLogger } from "../../src/utils";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "@excom/nucleus-test";
import { flush, mount, unregisterAll } from "./helpers";

describe("script URLs", () => {
  let warn: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    warn = vi.spyOn(QuarkLogger, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    unregisterAll();
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  const blocked = () =>
    warn.mock.calls.filter(([arg]) =>
      String((arg as { message?: string })?.message).includes(
        "blocked a script URL"
      )
    ).length;

  it("drops a data-driven script URL on every URL attribute", async () => {
    const { root } = mount(
      `<a data-url="javascript:alert(1)"></a>
       <form data-url=" JAVA&#9;SCRIPT:alert(1)"><button data-url="vbscript:x"></button></form>
       <iframe data-url="data:text/html,<script>alert(1)</script>"></iframe>
       <object data-url="javascript:alert(1)"></object>
       <video data-url="javascript:alert(1)"></video>`,
      `a { href: attr("data-url"); }
       form { action: attr("data-url"); }
       button { formaction: attr("data-url"); }
       iframe { src: attr("data-url"); }
       object { data: attr("data-url"); }
       video { poster: attr("data-url"); }`
    );
    await flush();
    expect(root.querySelector("a")!.hasAttribute("href")).toBe(false);
    expect(root.querySelector("form")!.hasAttribute("action")).toBe(false);
    expect(root.querySelector("button")!.hasAttribute("formaction")).toBe(false);
    expect(root.querySelector("iframe")!.hasAttribute("src")).toBe(false);
    expect(root.querySelector("object")!.hasAttribute("data")).toBe(false);
    expect(root.querySelector("video")!.hasAttribute("poster")).toBe(false);
    expect(blocked()).toBe(6);
  });

  it("keeps the last safe URL when the data turns into a script URL", async () => {
    const { root } = mount(
      `<a data-url="/users/1"></a>`,
      `a { href: attr("data-url"); }`
    );
    await flush();
    const a = root.querySelector("a")!;
    expect(a.getAttribute("href")).toBe("/users/1");
    a.setAttribute("data-url", "javascript:alert(1)");
    await flush();
    expect(a.getAttribute("href")).toBe("/users/1");
    expect(blocked()).toBe(1);
  });

  it("writes ordinary URLs and non-URL attributes as given", async () => {
    const { root } = mount(
      `<a data-url="https://example.com/?q=javascript:"></a>
       <img data-url="data:image/png;base64,iVBOR">
       <p data-url="javascript:alert(1)"></p>`,
      `a { href: attr("data-url"); }
       img { src: attr("data-url"); }
       p { title: attr("data-url"); }`
    );
    await flush();
    expect(root.querySelector("a")!.getAttribute("href")).toBe(
      "https://example.com/?q=javascript:"
    );
    expect(root.querySelector("img")!.getAttribute("src")).toBe(
      "data:image/png;base64,iVBOR"
    );
    expect(root.querySelector("p")!.getAttribute("title")).toBe(
      "javascript:alert(1)"
    );
    expect(blocked()).toBe(0);
  });
});

describe("event-handler attributes", () => {
  let warn: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    warn = vi.spyOn(QuarkLogger, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    unregisterAll();
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  const blocked = () =>
    warn.mock.calls.filter(([arg]) =>
      String((arg as { message?: string })?.message).includes(
        "blocked an event-handler attribute"
      )
    ).length;

  it("drops on* attributes, whatever the case, and warns once per write", async () => {
    const { root } = mount(
      `<img data-x="alert(1)"><b data-x="alert(1)"><i data-x="alert(1)"></i></b>`,
      `img { onerror: attr("data-x"); }
       b { OnClick: attr("data-x"); }
       i { onload: attr("data-x"); }`
    );
    await flush();
    expect(root.querySelector("img")!.hasAttribute("onerror")).toBe(false);
    expect(root.querySelector("b")!.hasAttribute("onclick")).toBe(false);
    expect(root.querySelector("i")!.hasAttribute("onload")).toBe(false);
    expect(blocked()).toBe(3);
  });

  it("keeps an existing handler value", async () => {
    const { root } = mount(
      `<b onclick="ok()" data-x="alert(1)"></b>`,
      `b { onclick: attr("data-x"); }`
    );
    await flush();
    expect(root.querySelector("b")!.getAttribute("onclick")).toBe("ok()");
    expect(blocked()).toBe(1);
  });

  it("writes dashed and data- names that merely start with on", async () => {
    const { root } = mount(
      `<b data-x="v"></b>`,
      `b { one-way: attr("data-x"); on-click: attr("data-x"); data-onclick: attr("data-x"); }`
    );
    await flush();
    const b = root.querySelector("b")!;
    expect(b.getAttribute("one-way")).toBe("v");
    expect(b.getAttribute("on-click")).toBe("v");
    expect(b.getAttribute("data-onclick")).toBe("v");
    expect(blocked()).toBe(0);
  });
});
