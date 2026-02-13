import { UIKitRoute } from "../../index";
import { describe, expect, it } from "@excom-dev/heft-rig/node_modules/vitest";

describe("UIKitRoute", () => {
  it("matches routes with params", () => {
    const route = new UIKitRoute("/users/:id", () => {});
    const match = route.match("/users/123");
    expect(match?.params).toEqual({ id: "123" });
  });

  it("supports nested matches when enabled", () => {
    const route = new UIKitRoute("/settings", () => {}, { matchNested: true });
    const match = route.match("/settings/profile");
    expect(match).not.toBeNull();
  });
});
