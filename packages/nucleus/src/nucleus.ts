import * as DOM from "@excom-dev/uikit-utils";
import { NucleusElement as NElement } from "./nucleus-element";
import { NucleusInternal as NInternal } from "./nucleus-internal";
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
  class NucleusElement extends NElement {}
  class NucleusInternal extends NInternal {}
  NucleusInternal.setup(optsConfig, NucleusElement);

  return NucleusInternal as unknown as ElementBuilder<Conf["props"], CustomTypes>
};

Nucleus.DOM = DOM as any;
Nucleus.compose = compose as any;

// @ts-ignore
if (import.meta.env.DEV) {
  // @ts-ignore TODO remove eventually
  window.Nucleus = Nucleus;
}
