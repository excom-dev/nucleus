import {
  afterEach,
  describe,
  expect,
  fixture,
  it,
  vi,
  wait,
} from "@excom-dev/heft-rig/profiles/default/config/test-utils";
import "../../index";

// `<content-tabs-header>` listens for native `click`. `_handleClick`
// runs synchronously, but body sync is batched through a microtask in the
// parent (`queueMicrotask` -> `_syncBodies`), so we tick once before
// asserting body state.
const clickHeader = async (header: Element) => {
  header.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  await wait(0);
};

const buildTabs = (attrs = "") =>
  fixture<HTMLContentTabsElement>(
    `<content-tabs ${attrs}>
      <content-tabs-header>Tab 1</content-tabs-header>
      <content-tabs-header>Tab 2</content-tabs-header>
      <content-tabs-body>Content 1</content-tabs-body>
      <content-tabs-body>Content 2</content-tabs-body>
    </content-tabs>`,
  );

const queryParts = (root: HTMLContentTabsElement) => {
  const headers = root.querySelectorAll("content-tabs-header");
  const bodies = root.querySelectorAll("content-tabs-body");
  return {
    header1: headers[0],
    header2: headers[1],
    body1: bodies[0],
    body2: bodies[1],
  };
};

describe("content-tabs", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("opens the clicked tab and closes others (default `single` behavior)", async () => {
    const tabs = buildTabs();
    const { header1, header2, body1, body2 } = queryParts(tabs);

    expect(header1).dom.to.equalTag(`<content-tabs-header></content-tabs-header>`);
    expect(header2).dom.to.equalTag(`<content-tabs-header></content-tabs-header>`);
    expect(body1).dom.to.equalTag(`<content-tabs-body></content-tabs-body>`);
    expect(body2).dom.to.equalTag(`<content-tabs-body></content-tabs-body>`);

    await clickHeader(header1);
    expect(header1).dom.to.equalTag(`<content-tabs-header is-open></content-tabs-header>`);
    expect(header2).dom.to.equalTag(`<content-tabs-header></content-tabs-header>`);
    expect(body1).dom.to.equalTag(`<content-tabs-body is-open></content-tabs-body>`);
    expect(body2).dom.to.equalTag(`<content-tabs-body></content-tabs-body>`);

    await clickHeader(header2);
    expect(header1).dom.to.equalTag(`<content-tabs-header></content-tabs-header>`);
    expect(header2).dom.to.equalTag(`<content-tabs-header is-open></content-tabs-header>`);
    expect(body1).dom.to.equalTag(`<content-tabs-body></content-tabs-body>`);
    expect(body2).dom.to.equalTag(`<content-tabs-body is-open></content-tabs-body>`);
  });

  it("treats `tab-type=single` the same as the default", async () => {
    const tabs = buildTabs(`tab-type="single"`);
    const { header1, header2, body1, body2 } = queryParts(tabs);

    await clickHeader(header1);
    expect(header1).dom.to.equalTag(`<content-tabs-header is-open></content-tabs-header>`);
    expect(body1).dom.to.equalTag(`<content-tabs-body is-open></content-tabs-body>`);

    // Re-clicking an already-open header in `single` keeps it open —
    // `_handleClick` unconditionally sets `is-open` true outside of
    // `toggle`/`multi`.
    await clickHeader(header1);
    expect(header1).dom.to.equalTag(`<content-tabs-header is-open></content-tabs-header>`);
    expect(header2).dom.to.equalTag(`<content-tabs-header></content-tabs-header>`);
    expect(body1).dom.to.equalTag(`<content-tabs-body is-open></content-tabs-body>`);
    expect(body2).dom.to.equalTag(`<content-tabs-body></content-tabs-body>`);
  });

  it("keeps multiple tabs open with `tab-type=multi`", async () => {
    const tabs = buildTabs(`tab-type="multi"`);
    const { header1, header2, body1, body2 } = queryParts(tabs);

    await clickHeader(header1);
    expect(header1).dom.to.equalTag(`<content-tabs-header is-open></content-tabs-header>`);
    expect(header2).dom.to.equalTag(`<content-tabs-header></content-tabs-header>`);
    expect(body1).dom.to.equalTag(`<content-tabs-body is-open></content-tabs-body>`);
    expect(body2).dom.to.equalTag(`<content-tabs-body></content-tabs-body>`);

    await clickHeader(header2);
    expect(header1).dom.to.equalTag(`<content-tabs-header is-open></content-tabs-header>`);
    expect(header2).dom.to.equalTag(`<content-tabs-header is-open></content-tabs-header>`);
    expect(body1).dom.to.equalTag(`<content-tabs-body is-open></content-tabs-body>`);
    expect(body2).dom.to.equalTag(`<content-tabs-body is-open></content-tabs-body>`);

    // Clicking again toggles that tab off and leaves the other untouched —
    // the parent does NOT auto-close peers in `multi`.
    await clickHeader(header1);
    expect(header1).dom.to.equalTag(`<content-tabs-header></content-tabs-header>`);
    expect(header2).dom.to.equalTag(`<content-tabs-header is-open></content-tabs-header>`);
    expect(body1).dom.to.equalTag(`<content-tabs-body></content-tabs-body>`);
    expect(body2).dom.to.equalTag(`<content-tabs-body is-open></content-tabs-body>`);
  });

  it("closes the clicked tab when re-clicked with `tab-type=toggle`", async () => {
    const tabs = buildTabs(`tab-type="toggle"`);
    const { header1, header2, body1, body2 } = queryParts(tabs);

    await clickHeader(header1);
    expect(header1).dom.to.equalTag(`<content-tabs-header is-open></content-tabs-header>`);
    expect(body1).dom.to.equalTag(`<content-tabs-body is-open></content-tabs-body>`);

    // Same header again -> closes it (toggle off).
    await clickHeader(header1);
    expect(header1).dom.to.equalTag(`<content-tabs-header></content-tabs-header>`);
    expect(header2).dom.to.equalTag(`<content-tabs-header></content-tabs-header>`);
    expect(body1).dom.to.equalTag(`<content-tabs-body></content-tabs-body>`);
    expect(body2).dom.to.equalTag(`<content-tabs-body></content-tabs-body>`);

    // Different header -> opens it, closes others (single-style switch).
    await clickHeader(header1);
    await clickHeader(header2);
    expect(header1).dom.to.equalTag(`<content-tabs-header></content-tabs-header>`);
    expect(header2).dom.to.equalTag(`<content-tabs-header is-open></content-tabs-header>`);
    expect(body1).dom.to.equalTag(`<content-tabs-body></content-tabs-body>`);
    expect(body2).dom.to.equalTag(`<content-tabs-body is-open></content-tabs-body>`);
  });

  it("pairs a header to its body by `tab-name` when set", async () => {
    const tabs = fixture<HTMLContentTabsElement>(
      `<content-tabs>
        <content-tabs-header tab-name="a">A</content-tabs-header>
        <content-tabs-header tab-name="b">B</content-tabs-header>
        <content-tabs-body tab-name="b">Body B</content-tabs-body>
        <content-tabs-body tab-name="a">Body A</content-tabs-body>
      </content-tabs>`,
    );
    const headerA = tabs.querySelector(
      'content-tabs-header[tab-name="a"]',
    ) as HTMLContentTabsHeaderElement;
    const bodyA = tabs.querySelector(
      'content-tabs-body[tab-name="a"]',
    ) as HTMLContentTabsBodyElement;
    const bodyB = tabs.querySelector(
      'content-tabs-body[tab-name="b"]',
    ) as HTMLContentTabsBodyElement;

    await clickHeader(headerA);
    expect(bodyA).dom.to.equalTag(`<content-tabs-body tab-name="a" is-open></content-tabs-body>`);
    expect(bodyB).dom.to.equalTag(`<content-tabs-body tab-name="b"></content-tabs-body>`);
  });

  it("isolates nested content-tabs from the outer instance", async () => {
    const tabs = fixture<HTMLContentTabsElement>(
      `<content-tabs id="outer">
        <content-tabs-header>Outer 1</content-tabs-header>
        <content-tabs-header>Outer 2</content-tabs-header>
        <content-tabs-body>
          <content-tabs id="inner">
            <content-tabs-header>Inner 1</content-tabs-header>
            <content-tabs-header>Inner 2</content-tabs-header>
            <content-tabs-body>Inner content 1</content-tabs-body>
            <content-tabs-body>Inner content 2</content-tabs-body>
          </content-tabs>
        </content-tabs-body>
        <content-tabs-body>Outer content 2</content-tabs-body>
      </content-tabs>`,
    );
    const outer = tabs;
    const inner = tabs.querySelector("#inner") as HTMLContentTabsElement;
    const outerHeaders = [
      ...outer.querySelectorAll("content-tabs-header"),
    ].filter((h) => h.closest("content-tabs") === outer);
    const innerHeaders = [...inner.querySelectorAll("content-tabs-header")];

    // Click the inner header — only the inner pair flips; the outer stays
    // closed despite the event bubbling through it (parent stops propagation).
    await clickHeader(innerHeaders[1]);
    expect(innerHeaders[0]).dom.to.equalTag(`<content-tabs-header>Inner 1</content-tabs-header>`);
    expect(innerHeaders[1]).dom.to.equalTag(`<content-tabs-header is-open>Inner 2</content-tabs-header>`);
    expect(outerHeaders[0]).dom.to.equalTag(`<content-tabs-header>Outer 1</content-tabs-header>`);
    expect(outerHeaders[1]).dom.to.equalTag(`<content-tabs-header>Outer 2</content-tabs-header>`);
  });
});
