import { Nucleus } from "../../nucleus";
import { wrapTemplateElement } from "../../common";

export const TemplateInclude = wrapTemplateElement(
  Nucleus({
    tag: "template-include",
    props: {
      templateRef: "string",
      isDisabled: "boolean",
      isSuccess: "boolean",
      isLoading: "boolean",
      isError: "boolean",
      templatePromise: "object",
      renderChildren: "effector",
      cancelRequest: "effector",
    },
  })
    .onPropUnset("isDisabled", ({ templateRef, isLoading }) =>
      activeCb({ templateRef, isLoading })
    )
    .onPropSet(
      "templateRef",
      ({ templateRef, isLoading, isDisabled }) =>
        !isDisabled && activeCb({ templateRef, isLoading })
    )
);

function activeCb({ templateRef, isLoading }) {
  return (
    templateRef &&
    !isLoading && {
      isLoading: true,
      isSuccess: false,
      isError: null,
      templatePromise: null,
    }
  );
}
