import { Nucleus } from "../../nucleus";
import { wrapTemplateElement } from "../../common";

export const TemplateInclude = wrapTemplateElement(
  Nucleus({
    tag: "template-include",
    props: {
      templateRef: "string",
      success: "boolean",
      loading: "boolean",
      error: "string",
      templatePromise: "object",
    },
  }).onPropSet(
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
);
