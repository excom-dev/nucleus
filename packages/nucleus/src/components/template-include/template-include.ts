import { Nuke } from "../../nucleus";
// import "sass"
// import '../../styles/pokemon-demo.module.scss';
import { resolveTemplate } from "../../common";

export const TemplateInclude = Nuke({
  tag: "template-include",
  props: {
    templateRef: "string",
    success: "boolean",
    loading: "boolean",
    error: "string",
    templatePromise: "object",
  },
})
  .onPropSet(
    "templateRef",
    ({ templateRef, loading }) =>
      templateRef &&
      !loading && {
        loading: true,
        success: false,
        error: null,
        templatePromise: null,
      }
  )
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
          "template-include-insert",
          { detail: [...(content.cloneNode(true) as HTMLTemplateElement).children] },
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
  .onEventDefault("template-include-insert", ({ detail }) => {
    return {
      replaceChildren: detail,
    };
  });
