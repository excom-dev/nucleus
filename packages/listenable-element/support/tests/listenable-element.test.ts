import { ListenableElement } from "../../index";
import {
  describe,
  expect,
  it,
  vi,
} from "@excom-dev/heft-rig/node_modules/vitest";

describe("ListenableElement", () => {
  it("invokes actionHandler via handleEvent", () => {
    const tag = "listenable-element-test";
    if (!customElements.get(tag)) {
      ListenableElement.define(tag);
    }
    const element = document.createElement(tag) as any;
    const handler = vi.fn();
    element.actionHandler = handler;
    element.handleEvent(new Event("click"));
    expect(handler).toHaveBeenCalled();
  });
});
