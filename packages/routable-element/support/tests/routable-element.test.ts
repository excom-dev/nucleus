import { RoutableElement } from "../../index";
import { describe, expect, it } from "@excom-dev/heft-rig/node_modules/vitest";

describe("RoutableElement", () => {
  it("throws when routeChanged is not implemented", () => {
    const tag = "routable-element-test";
    if (!customElements.get(tag)) {
      RoutableElement.define(tag);
    }
    const element = document.createElement(tag) as any;
    expect(() => element.routeChanged()).toThrowError(/routeChanged/);
  });
});
