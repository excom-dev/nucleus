import { Nucleus } from "../../nucleus";
import { wrapTemplateElement } from "../../common";

export const TemplateInclude = wrapTemplateElement(
  Nucleus({
    tag: "template-include",
    props: {
      templateRef: "string",
      isDisabled: "boolean",
      success: "boolean",
      loading: "boolean",
      error: "string",
      templatePromise: "object",
    },
  })
    .onPropUnset("isDisabled", ({ templateRef, loading }) =>
      activeCb({ templateRef, loading })
    )
    .onPropSet(
      "templateRef",
      ({ templateRef, loading, isDisabled }) =>
        !isDisabled && activeCb({ templateRef, loading })
    )
);

function activeCb({ templateRef, loading }) {
  return (
    templateRef &&
    !loading && {
      loading: true,
      success: false,
      error: null,
      templatePromise: null,
    }
  );
}
