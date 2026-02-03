import { Nucleus, ConstructorType } from "@excom-dev/nucleus";
import { Quark } from "@excom-dev/quark";
import { resolveModuleReference, fetchPlainText } from "@excom-dev/uikit-utils";
import { UIKitLogger } from "@excom-dev/uikit-logger";

type Mod = Record<string, any>;

export const QuarkSheet = Nucleus({
  tag: "quark-sheet",
  props: {
    // options
    srcUrl: String,
    defaultModule: String,
    // state
    isLoading: Boolean,
    isSuccess: Boolean,
    isError: Boolean,
    // private
    srcPromise: Promise as ConstructorType<Promise<string>>,
    srcText: {
      type: String,
      // is too lengthy to be an attr
      attr: false,
    },
    modulePromise: Promise as ConstructorType<Promise<Mod>>,
    moduleObject: Object as ConstructorType<Mod>,
    // quark reference
    quarkInstance: Quark,
  },
})
  /* If no src url, check for inline quark text */
  .onConnected(
    ({ srcUrl, textContent }) =>
      !srcUrl && textContent?.trim() && { srcText: textContent },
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
      },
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
