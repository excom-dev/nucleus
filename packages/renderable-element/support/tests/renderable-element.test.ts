import { RenderableElement } from "../../index";
import {
  describe,
  expect,
  it,
  vi,
} from "@excom-dev/heft-rig/node_modules/vitest";

describe("RenderableElement", () => {
  it("resolves render promise handlers", () => {
    const tag = "renderable-element-test";
    if (!customElements.get(tag)) {
      RenderableElement.define(tag);
    }
    const element = document.createElement(tag) as any;
    const resolve = vi.fn();
    const reject = vi.fn();
    element.renderPromiseObject = { resolve, reject };
    element.resolveRenderPromise(element);
    expect(resolve).toHaveBeenCalled();
    expect(reject).not.toHaveBeenCalled();
  });
});
