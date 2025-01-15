import { resolveTemplate } from "./index";
import type { Nucleus } from "../nucleus";
type N = ReturnType<typeof Nucleus>;

export const wrapTemplateElement = <T>(_elementClass: T): T => {
  const elementClass = _elementClass as N;
  elementClass
    .onPropSet("loading", async (element) => {
      const { templateRef } = element;
      return {
        templatePromise: resolveTemplate(
          templateRef || ":scope > template",
          templateRef ? undefined : element
        )
      };
    })
    .onPropSet("templatePromise", async ({ templatePromise }) => {
      try {
        const content = await templatePromise;
        return {
          loading: false,
          success: true,
          templatePromise: null,
          emit: [
            `${elementClass.config.tag}-insert`,
            {
              detail: [content],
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
    .onEventDefault(`${elementClass.config.tag}-insert`, ({ detail }) => {
      return {
        replaceChildren: detail,
        ...(detail?.length
          ? { emit: ["quark-render", { bubbles: true }] }
          : {}),
      };
    });
  return elementClass;
};
