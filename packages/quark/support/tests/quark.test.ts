import { deref, minifyQuark, stringToHash } from "../../src/utils";
import { describe, expect, it } from "@excom-dev/heft-rig/node_modules/vitest";

describe("quark utils", () => {
  it("hashes strings deterministically", () => {
    expect(stringToHash("abc")).toBe(stringToHash("abc"));
    expect(stringToHash("abc")).not.toBe(stringToHash("abcd"));
  });

  it("minifies by removing comments", () => {
    const input = "/* comment */\n.foo { color: red; }\n// line";
    const result = minifyQuark(input);
    expect(result).toContain(".foo { color: red; }");
    expect(result).not.toMatch(/\/\*/);
    expect(result).not.toMatch(/\/\//);
  });

  it("dereferences values and WeakRefs", () => {
    const el = document.createElement("div");
    const ref = new WeakRef(el);
    expect(deref(el)).toBe(el);
    expect(deref(ref)).toBe(el);
  });
});
