import { regionOf, withoutRegions } from "../../src/regions.mjs";
import { describe, expect, it } from "@excom/nucleus-test";

const HTML = `<!-- #region head -->
<head></head>
<!-- #endregion head -->
<body>
    <!-- #region main -->
    <main>
      <!-- #region inner -->
      <p>Hi</p>
      <!-- #endregion inner -->

    </main>
    <!-- #endregion main -->
</body>
`;

describe("withoutRegions", () => {
  it("drops every marker line, in HTML, CSS and JS comments, and nothing else", () => {
    expect(withoutRegions(HTML)).toBe(
      "<head></head>\n<body>\n    <main>\n      <p>Hi</p>\n\n    </main>\n</body>\n"
    );
    expect(
      withoutRegions(
        "/* #region a */\na {}\n/* #endregion */\n// #region b\nx();\n  // #endregion b\n"
      )
    ).toBe("a {}\nx();\n");
  });

  it("keeps a comment that only mentions a region", () => {
    const text =
      "<!-- see #region head below -->\n/* #region: not a marker */\n// #region\n";
    expect(withoutRegions(text)).toBe(text);
  });

  it("reads CRLF lines, a label after the name and a dotted name", () => {
    expect(withoutRegions("// #region a\r\nx();\r\n// #endregion a\r\n")).toBe("x();\r\n");
    const labelled = "// #region head the page's head\n<head></head>\n// #endregion head, done\n";
    expect(regionOf(labelled, "head")).toBe("<head></head>");
    expect(regionOf("/* #region v1.2 */\r\n  a {}\r\n/* #endregion */\r\n", "v1.2")).toBe("a {}");
  });
});

describe("regionOf", () => {
  it("returns the region's lines, nested markers dropped, dedented", () => {
    expect(regionOf(HTML, "main")).toBe("<main>\n  <p>Hi</p>\n\n</main>");
    expect(regionOf(HTML, "inner")).toBe("<p>Hi</p>");
    expect(regionOf(HTML, "head")).toBe("<head></head>");
  });

  it("returns undefined for a region the file lacks or never closes", () => {
    expect(regionOf(HTML, "footer")).toBeUndefined();
    expect(
      regionOf("<!-- #region open -->\n<p></p>\n", "open")
    ).toBeUndefined();
  });

  it("returns an empty string for an empty region", () => {
    expect(regionOf("/* #region none */\n/* #endregion */\n", "none")).toBe("");
  });
});
