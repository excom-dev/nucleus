// @ts-nocheck
import { Nucleus } from "../../nucleus";
import Quark from "../../quark";
import { resolveSrcReference, resolveModuleReference } from "../../common";

export const QuarkSheet = Nucleus({
  tag: "quark-sheet",
  props: {
    srcUrl: "string",
    srcPromise: "promise",
    srcText: {
      type: "string",
      // is far too lengthy to be an attr
      attr: false,
    },
    defaultModule: "string",
    modulePromise: "promise",
    moduleObject: "object",
    quarkArgs: "object",
    quarkInstance: "object",
    isInline: "boolean",
    isLoading: "boolean",
    isSuccess: "boolean",
    isError: "boolean",
  },
})
  .onConnected(
    ({ srcUrl, textContent }) => textContent && !srcUrl && { isInline: true }
  )
  .onPropSet(
    ["srcUrl"],
    ({ srcUrl }) =>
      srcUrl && {
        isLoading: true,
        isInline: false,
        isSuccess: false,
        isError: false,
      }
  )
  .onPropSet("srcUrl", async ({ srcUrl, srcPromise }) => ({
    srcPromise: resolveSrcReference(srcUrl),
  }))
  .onPropUnset(["srcPromise", "modulePromise"], (_, { name }) => ({
    cancelPromise: [name],
  }))
  .onPromiseResolved("srcPromise", () => ({
    isError: false,
  }))
  .onPromiseRejected("srcPromise", () => ({
    isError: true,
  }))
  .onPromiseCancelled("srcPromise", () => ({
    isError: true,
  }))
  .onPropSet("srcPromise", async ({ srcPromise }) => ({
    srcText: (await srcPromise) as string,
  }))
  .onPropSet("defaultModule", async ({ defaultModule }) => ({
    moduleObject: {
      ...(await resolveModuleReference(defaultModule)),
    },
  }))
  .onPropSet(
    ["srcUrl", "srcText", "defaultModule", "moduleObject", "isInline"],
    (ce) => {
      const {
        srcUrl,
        srcText,
        textContent,
        defaultModule,
        moduleObject,
        isSuccess,
        isInline,
      } = ce;
      const sheetText = !isInline && srcUrl ? srcText : textContent;
      const mod = defaultModule ? moduleObject : {};

      if (ce.parentElement && sheetText && mod && !isSuccess) {
        return {
          isSuccess: false,
          isError: false,
          quarkArgs: {
            sheetElement: ce,
            src: sheetText,
            modules: { dfault: mod },
          },
        };
      }
    }
  )
  .onPropSet("quarkArgs", ({ quarkArgs, quarkInstance }) => {
    const args = quarkArgs as ConstructorParameters<typeof Quark>;
    try {
      if (quarkInstance) {
        quarkInstance.unregister();
      }
      return {
        quarkInstance: new Quark(args),
        isLoading: false,
        isSuccess: true,
      };
    } catch (e: any) {
      console.error(e);
      return { isLoading: false, isSuccess: false, isError: true };
    }
  })
  .onDisconnected(({ quarkInstance }) => {
    quarkInstance?.unregister();
  });
