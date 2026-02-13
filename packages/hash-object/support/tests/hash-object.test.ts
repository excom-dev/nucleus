import { hashObject } from "../../index";
import { describe, expect, it } from "@excom-dev/heft-rig/node_modules/vitest";

describe("hashObject", () => {
  it("returns deterministic hashes", () => {
    // returns deterministic hashes
    const first = hashObject({ a: 1, b: "two" });
    const second = hashObject({ a: 1, b: "two" });
    const different = hashObject({ a: 2, b: "two" });
    expect(first).toBe(second);
    expect(first).not.toBe(different);
  });

  it("returns hashes for complex objects", () => {
    const obj1 = { a: 1, b: "two", c: [{ d: 3 }, { e: 4 }] };
    const hash1 = hashObject(obj1);
    const obj2 = { a: 1, b: "two", c: [{ d: 3 }, { e: 4 }] };
    const hash2 = hashObject(obj2);
    expect(hash1).toBe(hash2);
    expect(hash1).not.toBe(
      hashObject({ a: 1, b: "two", c: [{ d: 3 }, { e: 5 }] })
    );
  });

  it("handles cycles without throwing", () => {
    const obj: Record<string, unknown> = { a: 1 };
    obj.self = obj;
    const result = hashObject(obj);
    expect(typeof result).toBe("string");
    expect(result.length).toBeGreaterThan(0);
  });
});
