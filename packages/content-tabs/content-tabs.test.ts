// @vitest-environment happy-dom
import { describe, it, expect, afterEach } from "@excom-dev/heft-rig/node_modules/vitest";
import "./index";

describe("content-tabs", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });
  it("has opens, closes and toggles from events", () => {
    document.body.innerHTML = `
    <content-tabs>
        <content-tab-header>Tab 1</content-tab-header>
        <content-tab-header>Tab 2</content-tab-header>
        <content-tab-body>Content 1</content-tab-body>
        <content-tab-body>Content 2</content-tab-body>
    </content-tabs>`;
    const contentTabs = document.querySelector("content-tabs");
    const header1 = contentTabs.querySelector(
      "content-tab-header:first-of-type"
    ) as HTMLContentTabHeaderElement;
    const header2 = contentTabs.querySelector(
      "content-tab-header:last-of-type"
    ) as HTMLContentTabHeaderElement;
    const tab1 = contentTabs.querySelector(
      "content-tab-body:first-of-type"
    ) as HTMLContentTabBodyElement;
    const tab2 = contentTabs.querySelector(
      "content-tab-body:last-of-type"
    ) as HTMLContentTabBodyElement;
    expect(header1.isOpen).to.be.false;
    expect(header2.isOpen).to.be.false;
    expect(tab1.isOpen).to.be.false;
    expect(tab2.isOpen).to.be.false;
    header1.dispatchEvent(
      new CustomEvent("content-tab-header-clicked", { bubbles: true })
    );
    expect(header1.isOpen).to.be.true;
    expect(header2.isOpen).to.be.false;
    expect(tab1.isOpen).to.be.true;
    expect(tab2.isOpen).to.be.false;
    header2.dispatchEvent(
      new CustomEvent("content-tab-header-clicked", { bubbles: true })
    );
    expect(header1.isOpen).to.be.false;
    expect(header2.isOpen).to.be.true;
    expect(tab1.isOpen).to.be.false;
    expect(tab2.isOpen).to.be.true;
  });

  it("has opens, closes and toggles from events with multiTab", () => {
    document.body.innerHTML = `
        <content-tabs multi-tab>
            <content-tab-header>Tab 1</content-tab-header>
            <content-tab-header>Tab 2</content-tab-header>
            <content-tab-body>Content 1</content-tab-body>
            <content-tab-body>Content 2</content-tab-body>
        </content-tabs>`;
    const contentTabs = document.querySelector("content-tabs");
    const header1 = contentTabs.querySelector(
      "content-tab-header:first-of-type"
    ) as HTMLContentTabHeaderElement;
    const header2 = contentTabs.querySelector(
      "content-tab-header:last-of-type"
    ) as HTMLContentTabHeaderElement;
    const tab1 = contentTabs.querySelector(
      "content-tab-body:first-of-type"
    ) as HTMLContentTabBodyElement;
    const tab2 = contentTabs.querySelector(
      "content-tab-body:last-of-type"
    ) as HTMLContentTabBodyElement;
    expect(header1.isOpen).to.be.false;
    expect(header2.isOpen).to.be.false;
    expect(tab1.isOpen).to.be.false;
    expect(tab2.isOpen).to.be.false;
    header1.dispatchEvent(
      new CustomEvent("content-tab-header-clicked", { bubbles: true })
    );
    expect(header1.isOpen).to.be.true;
    expect(header2.isOpen).to.be.false;
    expect(tab1.isOpen).to.be.true;
    expect(tab2.isOpen).to.be.false;
    header2.dispatchEvent(
      new CustomEvent("content-tab-header-clicked", { bubbles: true })
    );
    expect(header1.isOpen).to.be.true;
    expect(header2.isOpen).to.be.true;
    expect(tab1.isOpen).to.be.true;
    expect(tab2.isOpen).to.be.true;
  });
});
