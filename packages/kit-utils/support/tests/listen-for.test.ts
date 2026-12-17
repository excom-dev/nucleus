import { _parseListenFor } from "../../listen-for";
import { describe, expect, it } from "@excom/nucleus-test";

describe("parseListenFor", () => {
  it("splits events from lifecycles, keeping order", () => {
    expect(
      _parseListenFor(["submit", "lifecycle:connected", "click"]),
    ).toEqual({
      events: ["submit", "click"],
      lifecycles: ["connected"],
      unknown: [],
    });
  });

  it("knows all three lifecycles", () => {
    expect(
      _parseListenFor([
        "lifecycle:connected",
        "lifecycle:disconnected",
        "lifecycle:adopted",
      ]).lifecycles,
    ).toEqual(["connected", "disconnected", "adopted"]);
  });

  it("reports unknown lifecycle names, neither event nor lifecycle", () => {
    expect(_parseListenFor(["lifecycle:mount", "lifecycle:"])).toEqual({
      events: [],
      lifecycles: [],
      unknown: ["lifecycle:mount", "lifecycle:"],
    });
  });

  it("treats a bare lifecycle name as an event", () => {
    expect(_parseListenFor(["connected"]).events).toEqual(["connected"]);
  });

  it("drops duplicates and blanks", () => {
    expect(
      _parseListenFor([
        "click",
        "click",
        "",
        "lifecycle:connected",
        "lifecycle:connected",
        "lifecycle:x",
        "lifecycle:x",
      ]),
    ).toEqual({
      events: ["click"],
      lifecycles: ["connected"],
      unknown: ["lifecycle:x"],
    });
  });

  it("accepts null / undefined / empty", () => {
    const empty = { events: [], lifecycles: [], unknown: [] };
    expect(_parseListenFor(null)).toEqual(empty);
    expect(_parseListenFor(undefined)).toEqual(empty);
    expect(_parseListenFor([])).toEqual(empty);
  });
});
