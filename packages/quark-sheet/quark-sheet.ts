import { ConstructorType, Nucleus } from "@excom-dev/nucleus";
import { Quark } from "@excom-dev/quark";
import { UIKitLogger } from "@excom-dev/uikit-logger";
import { fetchPlainText, resolveModuleReference } from "@excom-dev/uikit-utils";

type Mod = Record<string, any>;

/**
 * Hosts a Quark orchestration sheet for its parent. Put markup and
 * `<quark-sheet>` as siblings under the same parent — Quark scopes to that
 * host. Inline sheet text, or load remote Quark via `src-url`. Optional
 * `default-module` registers JS helpers for expressions.
 *
 * @summary Load / own a Quark sheet for sibling markup.
 *
 * @example
 * <section>
 *   <quark-sheet>
 *     details[open] [bind-status] { content: "Open"; }
 *     details:not([open]) [bind-status] { content: "Closed"; }
 *   </quark-sheet>
 *   <details>
 *     <summary>Panel</summary>
 *     <span bind-status></span>
 *   </details>
 * </section>
 *
 * @fires quark-sheet-loading - After `is-loading` becomes true (fetch /
 *   module resolve in flight).
 * @fires quark-sheet-success - After the sheet parses and registers
 *   successfully (`is-success`).
 * @fires quark-sheet-error - After parse / fetch / module failure
 *   (`is-error`).
 */
export const QuarkSheet = Nucleus({
  tag: "quark-sheet",
  props: {
    /**
     * @option
     * URL of a remote `.quark` / text sheet. When set, contents are fetched
     * into the live sheet (replacing inline text).
     * @values <URL>
     */
    srcUrl: String,
    /**
     * @option
     * URL or module specifier for JS helpers available in sheet expressions
     * (registered as Quark's default module).
     * @values <URL> | <ModuleSpecifier>
     */
    defaultModule: String,
    /**
     * @state
     * Fetch / module resolve in progress.
     */
    isLoading: Boolean,
    /**
     * @state
     * Sheet parsed and registered on the host.
     */
    isSuccess: Boolean,
    /**
     * @state
     * Fetch, module, or Quark parse/register failed.
     */
    isError: Boolean,
    // private
    srcPromise: Promise as ConstructorType<Promise<string>>,
    /**
     * @state
     * Resolved sheet source text (from fetch or inline). Not reflected —
     * sheets can be large.
     */
    srcText: {
      type: String,
      // is too lengthy to be an attr
      attr: false,
    },
    modulePromise: Promise as ConstructorType<Promise<Mod>>,
    moduleObject: Object as ConstructorType<Mod>,
    /**
     * @state
     * Live `Quark` instance while registered.
     */
    quarkInstance: Quark,
  },
})
  /* If no src url, check for inline quark text */
  .onConnected(
    ({ srcUrl, textContent }) =>
      !srcUrl && textContent?.trim() && { srcText: textContent }
  )
  .onConnected((element) => {
    // if element was reconnected, it will have a quarkInstance, so we need to re-register it against new parent
    if (element.quarkInstance) {
      element.quarkInstance.register({
        sheetElement: element,
        modules: element.moduleObject
          ? { dfault: element.moduleObject }
          : undefined,
      });
    }
  })
  /* If src url, start fetch */
  .onPropSet("srcUrl", ({ srcUrl }) => {
    return {
      srcPromise: fetchPlainText(srcUrl),
    };
  })
  /* When srcPromise resolved, remove srcPromise property and set srcText */
  .onPromiseResolved("srcPromise", (_, result) => ({
    srcPromise: null,
    srcText: result.srcPromise as any,
  }))
  /* If defaultModule is set, start fetch */
  .onPropSet("defaultModule", ({ defaultModule }) => ({
    modulePromise: resolveModuleReference(defaultModule),
  }))
  /* When modulePromise resolved, remove modulePromise property and set moduleObject */
  .onPromiseResolved("modulePromise", (_, result) => ({
    modulePromise: null,
    moduleObject: result.modulePromise as any,
  }))
  /* If any promise is set, change states to loading */
  .onPropChanged(
    ["srcPromise", "modulePromise"],
    ({ srcPromise, modulePromise }) =>
      (srcPromise || modulePromise) && {
        isLoading: true,
        isSuccess: false,
        isError: false,
      }
  )
  /* If either promise fails, change states to error */
  .onPromiseRejected("srcPromise", handleRejection)
  .onPromiseRejected("modulePromise", handleRejection)
  /* When srcText or moduleObject is set, re-register quark sheet */
  .onPropChanged(["srcText", "moduleObject"], (element) => {
    const {
      srcText,
      srcPromise,
      defaultModule,
      moduleObject,
      modulePromise,
      quarkInstance,
    } = element;
    // If we're not actively waiting for a promise to resolve
    if (
      srcText &&
      !srcPromise &&
      (!defaultModule ? true : moduleObject && !modulePromise)
    ) {
      try {
        quarkInstance?.unregister();
        return {
          quarkInstance: new Quark({
            src: srcText,
          }),
          isLoading: false,
          isSuccess: true,
          isError: false,
        };
      } catch (e: any) {
        UIKitLogger.error(`quark-sheet error:`, e);
        return { isLoading: false, isSuccess: false, isError: true };
      }
    }
  })
  .onPropSet("quarkInstance", (element) => {
    element.quarkInstance?.register({
      sheetElement: element,
      ...(element.moduleObject
        ? { modules: { dfault: element.moduleObject } }
        : {}),
    });
  })
  .onPropSet("isError", () => ({ emit: ["quark-sheet-error"] }))
  .onPropSet("isSuccess", () => ({ emit: ["quark-sheet-success"] }))
  .onPropSet("isLoading", () => ({ emit: ["quark-sheet-loading"] }))
  /* When element is disconnected, clean up quark */
  .onDisconnected(({ quarkInstance }) => {
    quarkInstance?.unregister();
  });

function handleRejection(_, result: any) {
  UIKitLogger.error(`quark-sheet error:`, result);
  return {
    isLoading: false,
    isSuccess: false,
    isError: true,
  };
}
