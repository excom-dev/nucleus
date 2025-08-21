import { Nucleus } from "../../nucleus";
import Quark from "../../quark";
import { resolveModuleReference, CommonLogger } from "../../common";

type ConstructorOf<T> = new (...args: any) => T;

type Mod = Record<string, any>;

export const QuarkSheet = Nucleus({
  tag: "quark-sheet",
  props: {
    // sheet
    srcUrl: String,
    srcPromise: Promise as typeof Promise<string>,
    srcText: {
      type: String,
      // is too lengthy to be an attr
      attr: false,
    },
    // module
    defaultModule: String,
    modulePromise: Promise as typeof Promise<Mod>,
    moduleObject: Object as ConstructorOf<Mod>,
    // quark reference
    quarkInstance: Quark,
    // state attributes
    isLoading: Boolean,
    isSuccess: Boolean,
    isError: Boolean,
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
      srcPromise: fetch(srcUrl, {}).then((res) => res.text()),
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
  .onPropSet(["srcPromise", "modulePromise"], () => ({
    isLoading: true,
    isSuccess: false,
    isError: false,
  }))
  /* If either promise fails, change states to error */
  .onPromiseRejected(["srcPromise", "modulePromise"], (_, result) => {
    CommonLogger.error(`quark-sheet error:`, result);
    return {
      isLoading: false,
      isSuccess: false,
      isError: true,
    };
  })
  /* When srcText or moduleObject is set, re-register quark sheet */
  .onPropSet(["srcText", "moduleObject"], (element) => {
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
        CommonLogger.error(`quark-sheet error:`, e);
        return { isLoading: false, isSuccess: false, isError: true };
      }
    }
  })
  .onPropSet("quarkInstance", (element) => {
    element.quarkInstance?.register({
      sheetElement: element,
      modules: { dfault: element.moduleObject },
    });
  })
  .onPropSet("isError", () => ({ emit: ["quark-sheet-error"] }))
  .onPropSet("isSuccess", () => ({ emit: ["quark-sheet-success"] }))
  .onPropSet("isLoading", () => ({ emit: ["quark-sheet-loading"] }))
  /* When element is disconnected, clean up quark */
  .onDisconnected(({ quarkInstance }) => {
    quarkInstance?.unregister();
  });
