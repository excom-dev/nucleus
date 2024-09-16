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
      }
  )
  .onPropSet("loading", async ({ templateRef }) => {
    try {
      const content = await resolveTemplate(templateRef!);
      return {
        loading: false,
        success: true,
        replaceChildren: [
          ...(content.cloneNode(true) as HTMLTemplateElement).children,
        ],
      };
    } catch (e: any) {
      return {
        error: e.message,
        loading: false,
      };
    }
  });
