import { UIKitLogger } from "@excom-dev/uikit-logger";

// TODO lost this typing
type TNucleusInternal = any;

declare global {
  interface Window {
    getElementProps: (element: Element) => Record<string, any>;
  }
  interface Element {
    _n_?: TNucleusInternal;
  }
}

window.getElementProps = (element: Element) =>
  Object.fromEntries(
    Object.keys(element._n_?.ctr.runtimeConfig.props || {}).map((key) => [
      key,
      element[key],
    ])
  );

export const warnNonDashedAttrs = (internalCtr: TNucleusInternal["ctr"]) => {
  const getNonDashedAttrs = Object.values(internalCtr.builtConfig.props)
    .map((p: any) => p.attr)
    .filter((attr) => attr && !attr.includes("-"));
  if (getNonDashedAttrs.length > 0) {
    UIKitLogger.warn(
      `Nucleus warning: It is recommended that custom attributes contain dashes to prevent clashes with current or future native attributes. Element \`${
        internalCtr.builtConfig.tag
      }\` has configured these non-dashed attributes: ${getNonDashedAttrs
        .map((f) => `[${f}]`)
        .join(", ")}.`
    );
  }
};

export const warnDataAndAriaAttrs = (internalCtr: TNucleusInternal["ctr"]) => {
  const getDataAndAriaAttrs = Object.values(internalCtr.builtConfig.props)
    .map((p: any) => p.attr)
    .filter(
      (attr) => attr && (attr.startsWith("data-") || attr.startsWith("aria-"))
    );

  if (getDataAndAriaAttrs.length > 0) {
    UIKitLogger.warn(
      `Nucleus warning: It is recommended that custom attributes do not start with \`data-\` or \`aria-\` to prevent unexpected behavior on those attributes getters/setters/serialization. Element \`${
        internalCtr.builtConfig.tag
      }\` has configured these attributes: ${getDataAndAriaAttrs
        .map((f) => `[${f}]`)
        .join(", ")}.`
    );
  }
};

const dummyElement = document.createElement("div");
export const warnConflictingProp = (name: string) => {
  if (name in dummyElement) {
    UIKitLogger.warn(
      `Overriding existing property "${name}". Hope you know what you're doing!`
    );
  }
};
