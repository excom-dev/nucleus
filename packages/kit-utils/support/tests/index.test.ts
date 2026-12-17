import * as index from "../../index";
import {
  describe,
  expect,
  it,
} from "@excom/nucleus-test";

describe("index", () => {
  it("re-exports the helper modules", () => {
    expect(index._BatchManager).toBeTypeOf("function");
    expect(index._deepMerge).toBeTypeOf("function");
    expect(index._Converter).toBeTypeOf("object");
    expect(index.TokenList).toBeTypeOf("function");
    expect(index._resolveTemplateContent).toBeTypeOf("function");
    expect(index.formToJson).toBeTypeOf("function");
    expect(index._observeProperty).toBeTypeOf("function");
    expect(index._QueueManager).toBeTypeOf("function");
    expect(index._mergeSearchParamsIntoUrl).toBeTypeOf("function");
    expect(index.fetchRecord).toBeTypeOf("function");
    expect(index.templateIdentity).toBeTypeOf("function");
    expect(index._HYDRATION_ISLAND_ID).toBe("nucleus-hydration");
  });

  // every other export is `_`-prefixed: for sibling packages, not app code
  it("exports no unprefixed runtime value beyond the public API", () => {
    expect(
      Object.keys(index)
        .filter((name) => !name.startsWith("_"))
        .sort()
    ).toEqual([
      "LoopGuard",
      "TokenList",
      "fetchRecord",
      "formToJson",
      "holdHydration",
      "htmlIdentity",
      "isServerRender",
      "replaceNonTemplateChildren",
      "selectAll",
      "selectOne",
      "templateIdentity",
      "whenHydrated",
    ]);
  });
});
