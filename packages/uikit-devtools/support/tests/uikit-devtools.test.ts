import { importDevtools } from "../../index";
import { describe, expect, it } from "@excom-dev/heft-rig/node_modules/vitest";

describe("importDevtools", () => {
  it("returns undefined when debug is disabled", async () => {
    const result = await importDevtools();
    expect(result).toBeUndefined();
  });
});
