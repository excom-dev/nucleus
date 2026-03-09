import {
  afterEach,
  describe,
  expect,
  fixture,
  it,
  vi,
} from "@excom-dev/heft-rig/profiles/default/config/test-utils";
import "../../index";

describe("content-tabs", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("has opens, closes and toggles from events", () => {
    const contentTabs = fixture<HTMLContentTabsElement>(
      `<content-tabs>
        <content-tab-header>Tab 1</content-tab-header>
        <content-tab-header>Tab 2</content-tab-header>
        <content-tab-body>Content 1</content-tab-body>
        <content-tab-body>Content 2</content-tab-body>
      </content-tabs>`,
    );
    const header1 = contentTabs.querySelectorAll("content-tab-header")[0];
    const header2 = contentTabs.querySelectorAll("content-tab-header")[1];
    const tab1 = contentTabs.querySelectorAll("content-tab-body")[0];
    const tab2 = contentTabs.querySelectorAll("content-tab-body")[1];
    expect(header1).dom.to.equalTag(`<content-tab-header></content-tab-header>`);
    expect(header2).dom.to.equalTag(`<content-tab-header></content-tab-header>`);
    expect(tab1).dom.to.equalTag(`<content-tab-body></content-tab-body>`);
    expect(tab2).dom.to.equalTag(`<content-tab-body></content-tab-body>`);
    header1.dispatchEvent(
      new CustomEvent("content-tab-header-clicked", { bubbles: true }),
    );
    expect(header1).dom.to.equalTag(`<content-tab-header is-open></content-tab-header>`);
    expect(header2).dom.to.equalTag(`<content-tab-header></content-tab-header>`);
    expect(tab1).dom.to.equalTag(`<content-tab-body is-open></content-tab-body>`);
    expect(tab2).dom.to.equalTag(`<content-tab-body></content-tab-body>`);
    header2.dispatchEvent(
      new CustomEvent("content-tab-header-clicked", { bubbles: true }),
    );
    expect(header1).dom.to.equalTag(`<content-tab-header></content-tab-header>`);
    expect(header2).dom.to.equalTag(`<content-tab-header is-open></content-tab-header>`);
    expect(tab1).dom.to.equalTag(`<content-tab-body></content-tab-body>`);
    expect(tab2).dom.to.equalTag(`<content-tab-body is-open></content-tab-body>`);
  });

  it("has opens, closes and toggles from events with multiTab", () => {
    const contentTabs = fixture<HTMLContentTabsElement>(
      `<content-tabs multi-tab>
        <content-tab-header>Tab 1</content-tab-header>
        <content-tab-header>Tab 2</content-tab-header>
        <content-tab-body>Content 1</content-tab-body>
        <content-tab-body>Content 2</content-tab-body>
      </content-tabs>`,
    );
    const header1 = contentTabs.querySelectorAll("content-tab-header")[0];
    const header2 = contentTabs.querySelectorAll("content-tab-header")[1];
    const tab1 = contentTabs.querySelectorAll("content-tab-body")[0];
    const tab2 = contentTabs.querySelectorAll("content-tab-body")[1];
    expect(header1).dom.to.equalTag(`<content-tab-header></content-tab-header>`);
    expect(header2).dom.to.equalTag(`<content-tab-header></content-tab-header>`);
    expect(tab1).dom.to.equalTag(`<content-tab-body></content-tab-body>`);
    expect(tab2).dom.to.equalTag(`<content-tab-body></content-tab-body>`);
    header1.dispatchEvent(
      new CustomEvent("content-tab-header-clicked", { bubbles: true }),
    );
    expect(header1).dom.to.equalTag(`<content-tab-header is-open></content-tab-header>`);
    expect(header2).dom.to.equalTag(`<content-tab-header></content-tab-header>`);
    expect(tab1).dom.to.equalTag(`<content-tab-body is-open></content-tab-body>`);
    expect(tab2).dom.to.equalTag(`<content-tab-body></content-tab-body>`);
    header2.dispatchEvent(
      new CustomEvent("content-tab-header-clicked", { bubbles: true }),
    );
    expect(header1).dom.to.equalTag(`<content-tab-header is-open></content-tab-header>`);
    expect(header2).dom.to.equalTag(`<content-tab-header is-open></content-tab-header>`);
    expect(tab1).dom.to.equalTag(`<content-tab-body is-open></content-tab-body>`);
    expect(tab2).dom.to.equalTag(`<content-tab-body is-open></content-tab-body>`);
  });
});
