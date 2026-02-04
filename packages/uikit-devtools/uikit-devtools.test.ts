import { describe, expect, it } from "@excom-dev/heft-rig/node_modules/vitest";
import { importDevtools } from "./index";

describe("importDevtools", () => {
  it("returns undefined when debug is disabled", async () => {
    const result = await importDevtools();
    expect(result).toBeUndefined();
  });
});
