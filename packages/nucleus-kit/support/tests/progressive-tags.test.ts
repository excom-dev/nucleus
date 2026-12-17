/**
 * The progressive table against the all-in entry: every element `index.ts`
 * registers must be loadable on demand, and nothing more. A package added to
 * `index.ts` alone fails here.
 */
import { describe, expect, it, vi } from "@excom/nucleus-test";

describe("nucleus-kit progressive tags", () => {
  it("are exactly the elements index.ts defines", async () => {
    const define = vi.spyOn(customElements, "define");
    await import("../../index");
    const defined = define.mock.calls.map(([tag]) => tag);
    define.mockRestore();
    // after the spy: the progressive entry registers nothing up front
    const { PROGRESSIVE_TAGS } = await import("../../nucleus-kit.progressive");
    expect(defined.length).toBeGreaterThan(30);
    expect([...PROGRESSIVE_TAGS].sort()).toEqual([...new Set(defined)].sort());
  });
});
