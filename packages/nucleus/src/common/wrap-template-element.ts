import { resolveTemplate } from "./index";
import type { Nucleus } from "../nucleus";

export const wrapTemplateElement = <T extends ReturnType<typeof Nucleus<any>>>(
  element: T
): T => {
  element
    .onPropSet("loading", async ({ templateRef }) => ({
      templatePromise: resolveTemplate(templateRef!),
    }))
    .onPropSet("templatePromise", async ({ templatePromise }) => {
      try {
        const content = await templatePromise;
        return {
          loading: false,
          success: true,
          templatePromise: null,
          emit: [
            `${element.config.tag}-insert`,
            {
              detail: [
                ...(content.cloneNode(true) as HTMLTemplateElement).children,
              ],
            },
          ],
        };
      } catch (e: any) {
        return {
          error: e.message,
          success: false,
          loading: false,
          templatePromise: null,
        };
      }
    })
    .onEventDefault(`${element.config.tag}-insert`, ({ detail }) => {
      return {
        replaceChildren: detail,
        ...(detail?.length
          ? { emit: ["quark-render", { bubbles: true }] }
          : {}),
      };
    });
  return element;
};
