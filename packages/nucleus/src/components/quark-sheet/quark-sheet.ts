import { Nucleus } from "../../nucleus";
import Quark, { Vars, QuarkOptions } from "../../quark";
// import { resolveModuleReference } from "../../utils";

const pathJoin = (parts: string[], sep?: string) => {
  const separator = sep || "/";
  parts = parts.map((part, index) => {
    if (index) {
      part = part.replace(new RegExp("^" + separator), "");
    }
    if (index !== parts.length - 1) {
      part = part.replace(new RegExp(separator + "$"), "");
    }
    return part;
  });
  return parts.join(separator);
};

const resolveModuleReference = async (ref: string) =>
  await import(pathJoin([window.location.origin, ref]));
const resolveSrcReference = async (ref: string) =>
  await (await fetch(ref)).text();

const IDS = [];
const generateID = () => {
  const id = Math.random().toString(36).substr(2, 9);
  if (IDS.includes(id)) {
    return generateID();
  } else {
    IDS.push(id);
    return id;
  }
};

export const QuarkSheet = Nucleus({
  tag: "quark-sheet",
  props: {
    src: "string",
    defaultModule: "string",
    fetchedDefaultModule: "object",
    fetchedSrc: {
      type: "string",
      // is far to lengthy to be an attr
      attr: false,
    },
    quarkArgs: "object",
    quarkInstance: "object",
    inline: "boolean",
    loading: "boolean",
    success: "boolean",
    error: "string",
  },
})
  .onConnected(({ defaultModule, src, textContent }) =>
    textContent && !defaultModule && !src ? { inline: true } : { loading: true }
  )
  .onPropSet("src", async ({ src }) => ({
    fetchedSrc: await resolveSrcReference(src),
  }))
  .onPropSet("defaultModule", async ({ defaultModule }) => ({
    fetchedDefaultModule: {
      ...(await resolveModuleReference(defaultModule)),
    },
  }))
  .onPropSet(
    ["src", "fetchedSrc", "defaultModule", "fetchedDefaultModule", "inline"],
    (ce) => {
      const {
        src,
        fetchedSrc,
        textContent,
        defaultModule,
        fetchedDefaultModule,
        success,
        inline,
      } = ce
      const sheetText = !inline && src ? fetchedSrc : textContent;
      const mod = defaultModule ? fetchedDefaultModule : {};

      if (ce.parentElement && sheetText && mod && !success) {
        return {
          success: false,
          error: null,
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
        loading: false,
        success: true,
      };
    } catch (e: any) {
      console.error(e);
      return { loading: false, success: false, error: e.message };
    }
  })
  .onDisconnected(({ quarkInstance }) => {
    quarkInstance?.unregister();
  });
