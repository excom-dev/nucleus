import { resolveTemplate } from "./index";
import type { Nucleus } from "../nucleus";
import { replaceNonTemplateChildren } from "./index";
type N = ReturnType<typeof Nucleus>;

export const wrapTemplateElement = <T>(_elementClass: T): T => {
  const elementClass = _elementClass as N;
  elementClass
    .onPropSet("isLoading", async (element) => {
      const { templateRef } = element;
      return {
        templatePromise: resolveTemplate(
          templateRef || ":scope > template",
          templateRef ? undefined : element
        ),
      };
    })
    .onPropSet("templatePromise", async ({ templatePromise }) => {
      try {
        const content = await templatePromise;
        return {
          isError: false,
          isLoading: false,
          isSuccess: true,
          templatePromise: null,
          emit: [
            `${elementClass.config.tag}-insert`,
            {
              detail: [content],
            },
          ],
        };
      } catch (e: any) {
        console.error(e);
        if (e?.message === "CANCELLED") {
          return {
            isError: false,
            isLoading: false,
            isSuccess: false,
            templatePromise: null,
          };
        } else {
          return {
            isError: true,
            isSuccess: false,
            isLoading: false,
            templatePromise: null,
          };
        }
      }
    })
    .onEventDefault(
      `${elementClass.config.tag}-insert`,
      ({ target, detail }) => {
        replaceNonTemplateChildren(target, detail);
        return detail?.length
          ? { emit: ["quark-render", { bubbles: true }] }
          : {};
      }
    );
  return elementClass;
};
