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

const IDS = []
const generateID = () => {
  const id = Math.random().toString(36).substr(2, 9)
  if (IDS.includes(id)) {
    return generateID()
  } else {
    IDS.push(id)
    return id
  }
};

export const QuarkSheet = Nucleus({
  tag: "quark-sheet",
  props: {
    src: "string",
    variables: "string",
    fetchedVariables: "object",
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
  .onConnected(({ variables, src, textContent }) =>
    textContent && !variables && !src ? { inline: true } : { loading: true }
  )
  .onPropSet("src", async ({ src }) => ({
    fetchedSrc: await resolveSrcReference(src),
  }))
  .onPropSet("variables", async ({ variables }) => ({
    fetchedVariables: {
      ...(await resolveModuleReference(variables)),
    },
  }))
  .onPropSet(
    ["src", "fetchedSrc", "variables", "fetchedVariables", "inline"],
    ({
      src,
      fetchedSrc,
      textContent,
      variables,
      fetchedVariables,
      parentElement,
      success,
      inline,
    }) => {
      const sheet = !inline && src ? fetchedSrc : textContent;
      const vars = variables ? fetchedVariables : {};

      if (parentElement && sheet && vars && !success) {
        const hostId = generateID();
        parentElement.setAttribute("q-host-id", hostId);
        return {
          success: false,
          error: null,
          // TODO remove q-host-id hack when @scope is implemented
          quarkArgs: { host: parentElement, src: `${parentElement.localName}[q-host-id="${hostId}"]{${sheet}}`, variables: vars },
        };
      }
    }
  )
  .onPropSet("quarkArgs", ({ quarkArgs, quarkInstance }) => {
    const args = quarkArgs as {
      host: HTMLElement;
      src: string;
      variables?: Vars;
      options?: QuarkOptions;
    };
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
