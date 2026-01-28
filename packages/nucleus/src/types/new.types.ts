import type {
//   ConfigRenderRoot,
//   DefaultPropName,
//   EventsConfig,
//   Lifecycles,
  PropTypeKey,
  OptsPropConfig,
  MapPropType,
  PropConfig,
  NEvent,
} from "./element.types";
import { AnyFunction, Constructor } from "./shared.types";
import type { NucleusInternal as TNucleusInternal } from "../nucleus-internal";
import { NucleusElement } from "../nucleus-element";
import { Effector, Effect } from "./effect.types";

export type PropsConfigObj = Record<
  string,
  PropTypeKey | OptsPropConfig | Function
>;

export type ElementProps<P extends PropsConfigObj> = {
  [Name in keyof P]: P[Name] extends OptsPropConfig
    ? P[Name]["type"] extends Constructor
      ? P[Name]["defaultValue"] extends Function
        ? MapPropType<P[Name]["type"], P[Name]["defaultValue"]>
        : MapPropType<P[Name]["type"]>
      : never
    : P[Name] extends Constructor
      ? MapPropType<P[Name]>
      : never;
};

export type _PropsFromConfig<P extends PropsConfigObj, CT> = CT extends {}
  ? Omit<ElementProps<P>, keyof CT> & CT
  : ElementProps<P>;

declare const __customElement: unique symbol;

export type CustomElement<Props> = NucleusElement &
  Props & { readonly [__customElement]?: Props };

export type ElementCtor<Props> = new () => CustomElement<Props>;

/** Method signatures derived from a defineMethods FnObj. Used so effectors receive
 * element typed with all methods (enabling method-to-method calls). */
export type DefineMethodsSignatures<FnObj extends Record<string, AnyFunction>> = {
  [Name in keyof FnObj]: <
    RestArgs extends any[] = Parameters<FnObj[Name]> extends [
      any,
      ...infer Rest,
    ]
      ? Rest
      : never,
  >(
    ...args: RestArgs
  ) => ReturnType<FnObj[Name]> extends { returns: infer T } ? T : never;
};

/** Effector type for defineMethods: same as FnObj[K] but element is CE & methods. */
type DefineMethodsEffector<
  CE,
  FnObj extends Record<string, AnyFunction>,
  K extends keyof FnObj,
> = FnObj[K] extends (element: CE, ...args: infer R) => infer Ret
  ? (element: CE & DefineMethodsSignatures<FnObj>, ...args: R) => Ret
  : never;

export interface ElementBuilder<
  P extends PropsConfigObj,
  CT,
  Props = _PropsFromConfig<P, CT>,
  PropEnum = keyof Props,
  LCNames = PropEnum | PropEnum[],
  CE = CustomElement<Props>,
  EffectSpec = Effect<Props>,
> {
  Element: ElementCtor<Props>;
  Props: Props;
  defineMethods: <FnObj extends Record<string, Effector<CE, EffectSpec>>>(
    methods: { [K in keyof FnObj]: DefineMethodsEffector<CE, FnObj, K> },
  ) => ElementBuilder<P, CT & DefineMethodsSignatures<FnObj>>;
  onConstructed(fn: Effector<CE, EffectSpec>): this;
  offConstructed(fn: AnyFunction): this;
  onConnected(fn: Effector<CE, EffectSpec>): this;
  offConnected(fn: AnyFunction): this;
  onDisconnected(fn: Effector<CE, EffectSpec>): this;
  offDisconnected(fn: AnyFunction): this;
  onAdopted(fn: Effector<CE, EffectSpec>): this;
  offAdopted(fn: AnyFunction): this;
  onError(fn: Effector<CE, EffectSpec>): this;
  offError(fn: AnyFunction): this;
  onPropChanged(
    name: LCNames,
    fn: Effector<CE, EffectSpec, [Partial<Props>]>,
  ): this;
  offPropChanged(name: LCNames, fn: AnyFunction): this;
  onPropSet(
    name: LCNames,
    fn: Effector<CE, EffectSpec, [Partial<Props>]>,
  ): this;
  offPropSet(name: LCNames, fn: AnyFunction): this;
  onPropUnset(
    name: LCNames,
    fn: Effector<CE, EffectSpec, [Partial<Props>]>,
  ): this;
  offPropUnset(name: LCNames, fn: AnyFunction): this;
  onEffect(
    name: LCNames,
    fn: Effector<CE, EffectSpec, [Partial<Props>]>,
  ): this;
  offEffect(name: LCNames, fn: AnyFunction): this;
  onPromiseResolved(
    name: LCNames,
    fn: Effector<CE, EffectSpec, [Partial<Props>]>,
  ): this;
  offPromiseResolved(name: LCNames, fn: AnyFunction): this;
  onPromiseRejected(
    name: LCNames,
    fn: Effector<CE, EffectSpec, [Partial<Props>]>,
  ): this;
  offPromiseRejected(name: LCNames, fn: AnyFunction): this;
  onPromiseCancelled(
    name: LCNames,
    fn: Effector<CE, EffectSpec, [Partial<Props>]>,
  ): this;
  offPromiseCancelled(name: LCNames, fn: AnyFunction): this;
  onBroadcast(
    name: string,
    fn: Effector<
      CE,
      EffectSpec,
      [NEvent<EventTarget, EventTarget, CustomEvent>]
    >,
  ): this;
  offBroadcast(name: string, fn: AnyFunction): this;
  onEvent(
    name: string,
    fn: Effector<CE, EffectSpec, [NEvent<CE, unknown, CustomEvent>]>,
  ): this;
  offEvent(name: string, fn: AnyFunction): this;
  onEventDefault(
    name: string,
    fn: Effector<CE, EffectSpec, [NEvent<unknown, CE, CustomEvent>]>,
  ): this;
  offEventDefault(name: string, fn: AnyFunction): this;
  define: typeof TNucleusInternal.define;
  getPropConfig: (input: {
    prop?: string;
    attr?: string;
  }) => PropConfig | undefined;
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
