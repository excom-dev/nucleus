import { Nucleus } from "../../nucleus";
import Quark from "../../quark";
import { resolveSrcReference, resolveModuleReference } from "../../common";

export const QuarkSheet = Nucleus({
  tag: "quark-sheet",
  props: {
    srcUrl: "string",
    defaultModule: "string",
    fetchedDefaultModule: "object",
    fetchedSrc: {
      type: "string",
      // is far too lengthy to be an attr
      attr: false,
    },
    quarkArgs: "object",
    quarkInstance: "object",
    isInline: "boolean",
    isLoading: "boolean",
    isSuccess: "boolean",
    isError: "boolean",
  },
})
  .onConnected(
    ({ defaultModule, srcUrl, textContent }) =>
      textContent && !defaultModule && !srcUrl && { isInline: true }
  )
  .onPropSet(
    ["srcUrl", "didOnConnected"],
    ({ srcUrl, didOnConnected }) =>
      srcUrl &&
      didOnConnected && {
        isLoading: true,
        isInline: false,
        isSuccess: false,
        isError: false,
      }
  )
  .onPropSet("isLoading", async ({ srcUrl }) => ({
    fetchedSrc: await resolveSrcReference(srcUrl),
  }))
  .onPropSet("defaultModule", async ({ defaultModule }) => ({
    fetchedDefaultModule: {
      ...(await resolveModuleReference(defaultModule)),
    },
  }))
  .onPropSet(
    [
      "srcUrl",
      "fetchedSrc",
      "defaultModule",
      "fetchedDefaultModule",
      "isInline",
    ],
    (ce) => {
      const {
        srcUrl,
        fetchedSrc,
        textContent,
        defaultModule,
        fetchedDefaultModule,
        isSuccess,
        isInline,
      } = ce;
      const sheetText = !isInline && srcUrl ? fetchedSrc : textContent;
      const mod = defaultModule ? fetchedDefaultModule : {};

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
