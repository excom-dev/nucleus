import * as DOM from "@excom-dev/uikit-utils";
import {
  NucleusElement as NElement,
} from "./nucleus-element";
import { NucleusInternal as NInternal } from "./nucleus-internal";
import type {
  // AnyFunction,
  // DefaultProps,
  // Effector,
  // GuaranteedField,
  // NEvent,
  // NullField,
  OptsConfig,
  // OptsPropConfig,
  // PickRenderRootTag,
  // PropConfig,
  // MapPropType,
  // Constructor,
  // Effect,
  // BuiltConfig,
} from "./types";
import { compose } from "./utils/element";

// type PropsFromConfig<CustomTypes, Conf extends OptsConfig> = Omit<
//   {
//     [Name in keyof Conf["props"]]: Conf["props"][Name] extends OptsPropConfig
//       ? Conf["props"][Name]["type"] extends Constructor
//         ? Conf["props"][Name]["defaultValue"] extends Function
//           ? MapPropType<
//               Conf["props"][Name]["type"],
//               Conf["props"][Name]["defaultValue"]
//             >
//           : MapPropType<Conf["props"][Name]["type"]>
//         : never
//       : Conf["props"][Name] extends Constructor
//       ? MapPropType<Conf["props"][Name]>
//       : never;
//   },
//   keyof CustomTypes
// > &
//   DefaultProps &
//   CustomTypes;

// type RenderRootForConfig<Conf extends OptsConfig> =
//   PickRenderRootTag<Conf> extends HTMLElement ? PickRenderRootTag<Conf> : never;

type NucleusFactory = <
  _CustomTypes,
  _OptsConfig extends OptsConfig = OptsConfig
>(
  optsConfig: _OptsConfig
) => any
// ReturnType<
//   typeof buildProps<
//     _CustomTypes extends {} ? _CustomTypes : {},
//     typeof optsConfig
//   >
// >;

// type NucleusStatics = {
//   DOM: typeof DOM;
//   compose: typeof compose;
// };

// @ts-expect-error forced to lie about the return type
export const Nucleus: NucleusFactory & NucleusStatics = <
  _CustomTypes,
  _OptsConfig extends OptsConfig = OptsConfig
>(
  optsConfig: _OptsConfig
): any => {
  // Nucleus init
  class NucleusElement extends NElement {}
  class NucleusInternal extends NInternal {}
  NucleusInternal.setup(optsConfig, NucleusElement);

  return NucleusInternal;
};

Nucleus.DOM = DOM;
Nucleus.compose = compose as any;

if (import.meta.env.DEV) {
  // @ts-ignore TODO remove eventually
  window.Nucleus = Nucleus;
}

// function buildProps<_CustomTypes, Conf extends OptsConfig = OptsConfig>() {
//   // Props
//   type CustomTypes = _CustomTypes extends {} ? _CustomTypes : {};
//   // OptsConfig
//   type Props = PropsFromConfig<CustomTypes, Conf>;
//   type RenderRootElement = RenderRootForConfig<Conf>;
//   type RenderRoot = RenderRootElement;
//   type NLifecycleReturn = ReturnType<
//     typeof returnType<
//       CustomTypes,
//       Props & {
//         renderRoot: RenderRoot;
//       },
//       Conf
//     >
//   >;
//   return null as unknown as NLifecycleReturn;
// }

// function returnType<CustomTypes, Props, Conf>() {
//   // Attempting to improve type perf with BaseNative & BaseEffect<PropsWithoutEffectors>
//   // instead of BaseEffect<CustomElement>
//   type CustomElement = (typeof NElement) & Props;
//   type EffectSpec = Effect<Props>;
//   type PropEnum = keyof Props;
//   type NLifecycleReturn = typeof NucleusType;
//   type OnConstructed = (
//     fn: Effector<CustomElement, EffectSpec>
//   ) => NLifecycleReturn;
//   type OnLifecycle = (
//     fn: Effector<CustomElement, EffectSpec>
//   ) => NLifecycleReturn;
//   type OffLifecycle = AnyFunction<any[], NLifecycleReturn>;
//   type OffProp = (name: string, fn: AnyFunction) => NLifecycleReturn;
//   // TS constraint below checks if names is a single string, so it can guarantee that the callback will receive that non-nullable field
//   type OnPropSet = <Name extends PropEnum>(
//     name: Name,
//     fn: Effector<
//       GuaranteedField<CustomElement, Name>,
//       EffectSpec,
//       [Partial<Props>]
//     >
//   ) => NLifecycleReturn;
//   type OnPropUnset = <Name extends PropEnum>(
//     name: Name,
//     fn: Effector<NullField<CustomElement, Name>, EffectSpec, [Partial<Props>]>
//   ) => NLifecycleReturn;
//   type OnPropChanged = <Name extends PropEnum>(
//     name: Name,
//     fn: Effector<CustomElement, EffectSpec, [Partial<Props>]>
//   ) => NLifecycleReturn;
//   type OnEffect = (
//     names: Array<PropEnum>,
//     fn: Effector<CustomElement, EffectSpec, [Partial<Props>]>
//   ) => NLifecycleReturn;
//   type OnListener<Args extends any[]> = (
//     name: string,
//     fn: Effector<CustomElement, EffectSpec, Args>
//   ) => NLifecycleReturn;
//   type OffListener = (name: string, fn: AnyFunction) => NLifecycleReturn;

//   // export types
//   abstract class NucleusType {
//     // TS Export
//     static Element: CustomElement;
//     // For debugging
//     static EffectSpec: EffectSpec;
//     static Props: Props;
//     static Config: Conf;
//     static PropEnum: PropEnum;
//     static CustomTypes: CustomTypes;
//     static builtConfig: BuiltConfig;
//     static defineMethods: <
//       FnObj extends Record<string, Effector<CustomElement, EffectSpec>>,
//       MethodSignatures = {
//         [Name in keyof FnObj]: <
//           RestArgs extends any[] = Parameters<FnObj[Name]> extends [
//             any,
//             ...infer Rest
//           ]
//             ? Rest
//             : never
//         >(
//           ...args: RestArgs
//         ) => ReturnType<FnObj[Name]> extends { returns: infer T } ? T : never;
//       }
//     >(
//       methods: FnObj
//     ) => ReturnType<
//       typeof returnType<
//         CustomTypes & MethodSignatures,
//         Props & MethodSignatures,
//         Conf
//       >
//     >;
//     static onConstructed: OnConstructed;
//     static offConstructed: OffLifecycle;
//     static onConnected: OnLifecycle;
//     static offConnected: OffLifecycle;
//     static onAdopted: OnLifecycle;
//     static offAdopted: OffLifecycle;
//     static onDisconnected: OnLifecycle;
//     static offDisconnected: OffLifecycle;
//     static onError: (
//       fn: Effector<CustomElement, EffectSpec, [Error]>
//     ) => NLifecycleReturn;
//     static offError: OffLifecycle;
//     static onPropSet: OnPropSet;
//     static offPropSet: OffProp;
//     static onPropUnset: OnPropUnset;
//     static offPropUnset: OffProp;
//     static onPropChanged: OnPropChanged;
//     static offPropChanged: OffProp;
//     static onEffect: OnEffect;
//     static offEffect: OffProp;
//     static onPromiseResolved: OnPropSet;
//     static offPromiseResolved: OffProp;
//     static onPromiseRejected: OnPropSet;
//     static offPromiseRejected: OffProp;
//     static onPromiseCancelled: OnPropSet;
//     static offPromiseCancelled: OffProp;
//     static onBroadcast: OnListener<
//       [NEvent<EventTarget, EventTarget, CustomEvent>]
//     >;
//     static offBroadcast: OffListener;
//     static onEvent: OnListener<[NEvent<CustomElement, unknown, CustomEvent>]>;
//     static offEvent: OffListener;
//     static onEventDefault: OnListener<
//       [NEvent<unknown, CustomElement, CustomEvent>]
//     >;
//     static offEventDefault: OffListener;
//     static define: typeof NInternal.define;
//     static getPropConfig: (input: {
//       prop?: string;
//       attr?: string;
//     }) => PropConfig | undefined;
//   }
//   return null as unknown as NLifecycleReturn;
// }
