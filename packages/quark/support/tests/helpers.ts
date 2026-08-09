import { Quark } from "../../index";
import * as paint from "../../src/paint";
import {
  expect,
  fixture,
  vi,
  wait,
} from "@excom-dev/heft-rig/profiles/default/config/test-utils";

/** Sheet + targets must share a parent (Quark host = sheetElement.parent). */
export const createSheet = (
  bodyHtml: string,
  src: string,
  modules?: Record<string, unknown>,
) => {
  const root = fixture<HTMLElement>(
    `<section><div id="sheet"></div>${bodyHtml}</section>`,
  );
  const sheetElement = root.querySelector("#sheet") as HTMLElement;
  const quark = new Quark({ src });
  const register = () =>
    quark.register({
      sheetElement,
      ...(modules ? { modules: { dfault: modules } } : {}),
    });
  return { root, quark, sheetElement, register };
};

export const mount = (
  bodyHtml: string,
  src: string,
  modules?: Record<string, unknown>,
) => {
  const sheet = createSheet(bodyHtml, src, modules);
  sheet.register();
  return sheet;
};

/**
 * Quark settles across MutationObserver + double setTimeout(0) rule runs +
 * paint commit. Four macrotasks covers observer-driven updates.
 */
export const flush = async () => {
  await wait(0);
  await wait(0);
  await wait(0);
  await wait(0);
};

export type ComplexityBudget = {
  quarkRuns: number;
  ruleRuns: number;
  schedulePaint: number;
  querySelectorAll: number;
  matches: number;
  closest: number;
  setAttribute: number;
  removeAttribute: number;
  textContent: number;
  importNode: number;
};

/**
 * Count Quark work units (not wall-clock). Snapshots are the regression baseline.
 *
 * Start measuring before the work under test; call `take()` after it settles.
 * For observer-driven cases, apply triggering DOM writes *before* measuring so
 * harness mutations are not counted.
 *
 * Do not spy `queueRunRules` after `register()` — MutationObserver closes over
 * the original function at observe time.
 */
export const measureComplexity = (quark: Quark) => {
  const ruleRunsBefore = quark.rules.reduce((n, r) => n + r.numberOfRuns, 0);

  const runSpy = vi.spyOn(quark, "run");
  const paintSpy = vi.spyOn(paint, "schedulePaint");
  const qsaSpy = vi.spyOn(Element.prototype, "querySelectorAll");
  const matchesSpy = vi.spyOn(Element.prototype, "matches");
  const closestSpy = vi.spyOn(Element.prototype, "closest");
  const setAttrSpy = vi.spyOn(Element.prototype, "setAttribute");
  const removeAttrSpy = vi.spyOn(Element.prototype, "removeAttribute");
  const textContentSpy = vi.spyOn(Element.prototype, "textContent", "set");
  const importNodeSpy = vi.spyOn(document, "importNode");

  return {
    take: (): ComplexityBudget => ({
      quarkRuns: runSpy.mock.calls.length,
      ruleRuns:
        quark.rules.reduce((n, r) => n + r.numberOfRuns, 0) - ruleRunsBefore,
      schedulePaint: paintSpy.mock.calls.length,
      querySelectorAll: qsaSpy.mock.calls.length,
      matches: matchesSpy.mock.calls.length,
      closest: closestSpy.mock.calls.length,
      setAttribute: setAttrSpy.mock.calls.length,
      removeAttribute: removeAttrSpy.mock.calls.length,
      textContent: textContentSpy.mock.calls.length,
      importNode: importNodeSpy.mock.calls.length,
    }),
    stop: () => {
      runSpy.mockRestore();
      paintSpy.mockRestore();
      qsaSpy.mockRestore();
      matchesSpy.mockRestore();
      closestSpy.mockRestore();
      setAttrSpy.mockRestore();
      removeAttrSpy.mockRestore();
      textContentSpy.mockRestore();
      importNodeSpy.mockRestore();
    },
  };
};

export const expectComplexity = (budget: ComplexityBudget) => {
  expect(budget).toMatchSnapshot("complexity");
};
