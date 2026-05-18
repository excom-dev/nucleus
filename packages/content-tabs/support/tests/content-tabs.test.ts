import {
  afterEach,
  describe,
  expect,
  fixture,
  it,
  vi,
} from "@excom-dev/heft-rig/profiles/default/config/test-utils";
import "../../index";

const dispatchHeaderClick = (header: Element) =>
  header.dispatchEvent(
    new CustomEvent("content-tabs-header-clicked", { bubbles: true }),
  );

const buildTabs = (attrs = "") =>
  fixture<HTMLContentTabsElement>(
    `<content-tabs ${attrs}>
      <content-tabs-header>Tab 1</content-tabs-header>
      <content-tabs-header>Tab 2</content-tabs-header>
      <content-tabs-body>Content 1</content-tabs-body>
      <content-tabs-body>Content 2</content-tabs-body>
    </content-tabs>`,
  );

const queryParts = (root: HTMLContentTabsElement) => ({
  header1: root.querySelectorAll("content-tabs-header")[0],
  header2: root.querySelectorAll("content-tabs-header")[1],
  body1: root.querySelectorAll("content-tabs-body")[0],
  body2: root.querySelectorAll("content-tabs-body")[1],
});

describe("content-tabs", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("opens the clicked tab and closes others (default `single` behavior)", () => {
    const contentTabs = buildTabs();
    const { header1, header2, body1, body2 } = queryParts(contentTabs);

    expect(header1).dom.to.equalTag(`<content-tabs-header></content-tabs-header>`);
    expect(header2).dom.to.equalTag(`<content-tabs-header></content-tabs-header>`);
    expect(body1).dom.to.equalTag(`<content-tabs-body></content-tabs-body>`);
    expect(body2).dom.to.equalTag(`<content-tabs-body></content-tabs-body>`);

    dispatchHeaderClick(header1);
    expect(header1).dom.to.equalTag(`<content-tabs-header is-open></content-tabs-header>`);
    expect(header2).dom.to.equalTag(`<content-tabs-header></content-tabs-header>`);
    expect(body1).dom.to.equalTag(`<content-tabs-body is-open></content-tabs-body>`);
    expect(body2).dom.to.equalTag(`<content-tabs-body></content-tabs-body>`);

    dispatchHeaderClick(header2);
    expect(header1).dom.to.equalTag(`<content-tabs-header></content-tabs-header>`);
    expect(header2).dom.to.equalTag(`<content-tabs-header is-open></content-tabs-header>`);
    expect(body1).dom.to.equalTag(`<content-tabs-body></content-tabs-body>`);
    expect(body2).dom.to.equalTag(`<content-tabs-body is-open></content-tabs-body>`);
  });

  it("treats `tab-type=single` the same as the default", () => {
    const contentTabs = buildTabs(`tab-type="single"`);
    const { header1, header2, body1, body2 } = queryParts(contentTabs);

    dispatchHeaderClick(header1);
    expect(header1).dom.to.equalTag(`<content-tabs-header is-open></content-tabs-header>`);
    expect(body1).dom.to.equalTag(`<content-tabs-body is-open></content-tabs-body>`);

    // Re-clicking the already-open header in `single` mode keeps it open.
    dispatchHeaderClick(header1);
    expect(header1).dom.to.equalTag(`<content-tabs-header is-open></content-tabs-header>`);
    expect(header2).dom.to.equalTag(`<content-tabs-header></content-tabs-header>`);
    expect(body1).dom.to.equalTag(`<content-tabs-body is-open></content-tabs-body>`);
    expect(body2).dom.to.equalTag(`<content-tabs-body></content-tabs-body>`);
  });

  it("keeps multiple tabs open with `tab-type=multi`", () => {
    const contentTabs = buildTabs(`tab-type="multi"`);
    const { header1, header2, body1, body2 } = queryParts(contentTabs);

    dispatchHeaderClick(header1);
    expect(header1).dom.to.equalTag(`<content-tabs-header is-open></content-tabs-header>`);
    expect(header2).dom.to.equalTag(`<content-tabs-header></content-tabs-header>`);
    expect(body1).dom.to.equalTag(`<content-tabs-body is-open></content-tabs-body>`);
    expect(body2).dom.to.equalTag(`<content-tabs-body></content-tabs-body>`);

    dispatchHeaderClick(header2);
    expect(header1).dom.to.equalTag(`<content-tabs-header is-open></content-tabs-header>`);
    expect(header2).dom.to.equalTag(`<content-tabs-header is-open></content-tabs-header>`);
    expect(body1).dom.to.equalTag(`<content-tabs-body is-open></content-tabs-body>`);
    expect(body2).dom.to.equalTag(`<content-tabs-body is-open></content-tabs-body>`);

    // Clicking again toggles that tab off, leaves the other untouched.
    dispatchHeaderClick(header1);
    expect(header1).dom.to.equalTag(`<content-tabs-header></content-tabs-header>`);
    expect(header2).dom.to.equalTag(`<content-tabs-header is-open></content-tabs-header>`);
    expect(body1).dom.to.equalTag(`<content-tabs-body></content-tabs-body>`);
    expect(body2).dom.to.equalTag(`<content-tabs-body is-open></content-tabs-body>`);
  });

  it("closes the clicked tab when re-clicked with `tab-type=toggle`", () => {
    const contentTabs = buildTabs(`tab-type="toggle"`);
    const { header1, header2, body1, body2 } = queryParts(contentTabs);

    dispatchHeaderClick(header1);
    expect(header1).dom.to.equalTag(`<content-tabs-header is-open></content-tabs-header>`);
    expect(body1).dom.to.equalTag(`<content-tabs-body is-open></content-tabs-body>`);

    // Same header again -> closes it (toggle off).
    dispatchHeaderClick(header1);
    expect(header1).dom.to.equalTag(`<content-tabs-header></content-tabs-header>`);
    expect(header2).dom.to.equalTag(`<content-tabs-header></content-tabs-header>`);
    expect(body1).dom.to.equalTag(`<content-tabs-body></content-tabs-body>`);
    expect(body2).dom.to.equalTag(`<content-tabs-body></content-tabs-body>`);

    // Different header -> opens it, closes others (single-style switch).
    dispatchHeaderClick(header1);
    dispatchHeaderClick(header2);
    expect(header1).dom.to.equalTag(`<content-tabs-header></content-tabs-header>`);
    expect(header2).dom.to.equalTag(`<content-tabs-header is-open></content-tabs-header>`);
    expect(body1).dom.to.equalTag(`<content-tabs-body></content-tabs-body>`);
    expect(body2).dom.to.equalTag(`<content-tabs-body is-open></content-tabs-body>`);
  });

  it("isolates nested content-tabs from the outer instance", () => {
    const contentTabs = fixture<HTMLContentTabsElement>(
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
    const outer = contentTabs;
    const inner = contentTabs.querySelector("#inner") as HTMLContentTabsElement;
    const outerHeaders = [
      ...outer.querySelectorAll("content-tabs-header"),
    ].filter((h) => h.closest("content-tabs") === outer);
    const innerHeaders = [
      ...inner.querySelectorAll("content-tabs-header"),
    ];

    // Click the inner header — only the inner pair flips, the outer stays
    // closed despite the event bubbling through it.
    dispatchHeaderClick(innerHeaders[1]);
    expect(innerHeaders[0]).dom.to.equalTag(`<content-tabs-header>Inner 1</content-tabs-header>`);
    expect(innerHeaders[1]).dom.to.equalTag(`<content-tabs-header is-open>Inner 2</content-tabs-header>`);
    expect(outerHeaders[0]).dom.to.equalTag(`<content-tabs-header>Outer 1</content-tabs-header>`);
    expect(outerHeaders[1]).dom.to.equalTag(`<content-tabs-header>Outer 2</content-tabs-header>`);
  });
});
