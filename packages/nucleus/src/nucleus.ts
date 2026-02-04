import * as DOM from "@excom-dev/uikit-utils";
import { NucleusElement } from "./nucleus-element";
import { NucleusInternal } from "./nucleus-internal";
import { compose } from "./utils/element";
import { OptsConfig, ElementBuilder } from "./types";

// type RenderRootForConfig<Conf extends OptsConfig> =
//   PickRenderRootTag<Conf> extends HTMLElement ? PickRenderRootTag<Conf> : never;

// type NucleusStatics = {
//   DOM: typeof DOM;
//   compose: typeof compose;
// };

export function Nucleus<CustomTypes, Conf extends OptsConfig>(
  optsConfig: Conf,
) {
  // Nucleus init
  class CustomElement extends NucleusElement {}
  class CustomInternal extends NucleusInternal {}
  CustomInternal.setup(optsConfig, CustomElement);

  return CustomInternal as unknown as ElementBuilder<
    Conf,
    CustomTypes
  >;
}

Nucleus.DOM = DOM;
Nucleus.compose = compose;

if (import.meta.env.DEV) {
  // @ts-ignore remove in favor of devtools and/or umd approach
  window.Nucleus = Nucleus;
}
