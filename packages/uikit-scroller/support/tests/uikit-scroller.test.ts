import { getNearestScrollableContainer } from "../../index";
import {
  afterEach,
  describe,
  expect,
  it,
} from "@excom-dev/heft-rig/node_modules/vitest";

describe("getNearestScrollableContainer", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("returns document when no scrollable ancestors exist", () => {
    // returns document when no scrollable ancestors exist
    const child = document.createElement("div");
    document.body.appendChild(child);
    const result = getNearestScrollableContainer(child);
    expect(result).toBe(document);
  });

  it("returns nearest scrollable ancestor", () => {
    const container = document.createElement("div");
    container.style.overflowY = "auto";
    Object.defineProperty(container, "scrollHeight", {
      value: 200,
      configurable: true,
    });
    Object.defineProperty(container, "clientHeight", {
      value: 100,
      configurable: true,
    });
    const child = document.createElement("div");
    container.appendChild(child);
    document.body.appendChild(container);
    const result = getNearestScrollableContainer(child);
    expect(result).toBe(container);
  });
});
