import "../../index";
import { PROGRESSIVE_TAGS } from "../../nucleus-kit.progressive";
import {
  afterEach,
  describe,
  expect,
  it,
} from "@excom/heft-rig/node_modules/vitest";

describe("nucleus-kit", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("registers a few shared elements", () => {
    expect(customElements.get("content-drawer")).toBeTruthy();
    expect(customElements.get("detect-browser")).toBeTruthy();
    expect(customElements.get("dom-observer")).toBeTruthy();
  });

  // A custom attribute without a dash could collide with a native one.
  it("gives every element attribute a dash", () => {
    const configs = PROGRESSIVE_TAGS.map((tag) => ({
      tag,
      props: (customElements.get(tag) as any)?.getConfig?.()?.props,
    })).filter(({ props }) => props);
    expect(configs.length).toBe(PROGRESSIVE_TAGS.length);
    const dashless = configs.flatMap(({ tag, props }) =>
      Object.values(props as Record<string, { attr: string | false }>)
        .filter(({ attr }) => attr && !attr.includes("-"))
        .map(({ attr }) => `${tag}[${attr}]`)
    );
    expect(dashless).toEqual([]);
  });
});
