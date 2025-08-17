import NElement from "./nucleus-element";
import NInternal from "./nucleus-internal";
import * as DOM from "../common/dom";
import type {
  AnyFunction,
  BaseState,
  DefaultProps,
  Effector,
  GuaranteedField,
  NEvent,
  NullField,
  OptsConfig,
  OptsPropConfig,
  PickRenderRootTag,
  PropConfig,
  PropTypeKey,
  PropTypeMap,
  RS,
  Method,
} from "./types";

interface DefaultCustomTypes {}

export const Nucleus = <
  CustomTypes extends DefaultCustomTypes = DefaultCustomTypes,
  _OptsConfig extends OptsConfig = OptsConfig
>(
  optsConfig: _OptsConfig
) => {
  // OptsConfig
  type Conf = typeof optsConfig;
  // Props
  type P = Conf["props"];
  type Props = Omit<
    {
      [Name in keyof P]: P[Name] extends PropTypeKey
        ? PropTypeMap[P[Name]]
        : P[Name] extends OptsPropConfig
        ? PropTypeMap[P[Name]["type"]]
        : never;
    },
    keyof CustomTypes
  > &
    DefaultProps &
    CustomTypes;
  type _PropsWithoutEffectors = {
    [K in keyof Props as Props[K] extends AnyFunction ? never : K]: Props[K];
  };
  type PropEnum = keyof _PropsWithoutEffectors;
  type OneOrManyPropEnums = PropEnum | Array<PropEnum>;
  // Elements
  type RenderRootElement = PickRenderRootTag<Conf>;
  type PropsWithoutEffectors = _PropsWithoutEffectors & {
    renderRoot: BaseState<
      RenderRootElement extends HTMLElement ? RenderRootElement : never
    >;
  };
  type CustomElement = NucleusElement &
    _PropsWithoutEffectors & {
      renderRoot: RenderRootElement extends HTMLElement
        ? RenderRootElement
        : never;
    };

  // Nucleus init
  class NucleusElement extends NElement {}
  class NucleusInternal extends NInternal {}
  NucleusInternal.setup(optsConfig, NucleusElement);

  type ExtendFn = <
    CT extends DefaultCustomTypes = CustomTypes,
    A extends OptsConfig = Conf
  >(
    conf: A
  ) => ReturnType<typeof Nucleus<CT, Conf & A>>;

  type NLifecycleReturn = ReturnType<
    typeof returnType<
      PropsWithoutEffectors,
      CustomElement,
      OneOrManyPropEnums,
      PropEnum,
      RenderRootElement,
      Conf,
      CustomTypes,
      DefaultCustomTypes,
      {
        extend: ExtendFn;
      }
    >
  >;

  return NucleusInternal as unknown as NLifecycleReturn;
};
Nucleus.DOM = DOM;

if (import.meta.env.DEV) {
  // @ts-ignore TODO remove eventually
  window.Nucleus = Nucleus;
}

function returnType<
  Props,
  CustomElement,
  OneOrManyPropEnums,
  PropEnum,
  RenderRootElement,
  Conf,
  CustomTypes,
  DefaultCustomTypes,
  Include = {}
>() {
  // Attempting to improve type perf with BaseNative & BaseState<PropsWithoutEffectors>
  // instead of BaseState<CustomElement>

  type NLifecycleReturn = typeof NucleusType;
  type OnConstructed = (fn: Effector<Props, CustomElement>) => NLifecycleReturn;
  type OnLifecycle = (fn: Effector<Props, CustomElement>) => NLifecycleReturn;
  type OffLifecycle = AnyFunction<any[], NLifecycleReturn>;
  type OffProp = (
    names: OneOrManyPropEnums,
    fn: AnyFunction
  ) => NLifecycleReturn;
  // TS constraint below checks if names is a single string, so it can guarantee that the callback will receive that non-nullable field
  type OnPropSet = <Name extends OneOrManyPropEnums>(
    names: Name,
    fn: Effector<
      Props,
      Name extends PropEnum
        ? GuaranteedField<CustomElement, Name>
        : CustomElement,
      [Partial<Props>]
    >
  ) => NLifecycleReturn;
  type OnPropUnset = <Name extends OneOrManyPropEnums>(
    names: Name,
    fn: Effector<
      Props,
      Name extends PropEnum ? NullField<CustomElement, Name> : CustomElement,
      [Partial<Props>]
    >
  ) => NLifecycleReturn;
  type OnEffect = (
    names: OneOrManyPropEnums,
    fn: Effector<Props, CustomElement, [Partial<Props>]>
  ) => NLifecycleReturn;
  type OnListener<Args extends any[]> = (
    names: string | string[],
    fn: Effector<Props, CustomElement, Args>
  ) => NLifecycleReturn;
  type OffListener = (
    names: string | string[],
    fn: AnyFunction
  ) => NLifecycleReturn;

  // export types
  abstract class NucleusType {
    // TS Export
    static Element: CustomElement;
    // For debugging
    static ReturnState: RS<Props, CustomElement>;
    static RenderRootElement: RenderRootElement;
    static Props: Props;
    static PropEnum: PropEnum;
    // Actual properties
    static optsConfig: Conf;
    static CustomTypes: CustomTypes;
    static defineEffector: <
      Name extends string,
      Eff extends Effector<Props, CustomElement>,
      Params extends any[] = Parameters<Eff>,
      FirstArg = Params[0],
      RestArgs extends any[] = Params extends [FirstArg, ...infer Rest]
        ? Rest
        : never,
      RT = ReturnType<Eff>,
      RTT = RT extends { returns: infer T } ? T : never
    >(
      name: Name,
      effector: Eff
    ) => ReturnType<
      typeof returnType<
        Props,
        CustomElement & Record<Name, (...args: RestArgs) => RTT>,
        OneOrManyPropEnums,
        PropEnum,
        RenderRootElement,
        Conf,
        CustomTypes,
        DefaultCustomTypes
      >
    >;
    static onConstructed: OnConstructed;
    static offConstructed: OffLifecycle;
    static onConnected: OnLifecycle;
    static offConnected: OffLifecycle;
    static onAdopted: OnLifecycle;
    static offAdopted: OffLifecycle;
    static onDisconnected: OnLifecycle;
    static offDisconnected: OffLifecycle;
    static onPropSet: OnPropSet;
    static offPropSet: OffProp;
    static onPropUnset: OnPropUnset;
    static offPropUnset: OffProp;
    static onPropChanged: OnEffect;
    static offPropChanged: OffProp;
    static onEffect: OnEffect;
    static offEffect: OffProp;
    static onPromiseResolved: OnPropSet;
    static offPromiseResolved: OffProp;
    static onPromiseRejected: OnPropSet;
    static offPromiseRejected: OffProp;
    static onPromiseCancelled: OnPropSet;
    static offPromiseCancelled: OffProp;
    static onBroadcast: OnListener<
      [NEvent<EventTarget, EventTarget, CustomEvent>]
    >;
    static offBroadcast: OffListener;
    static onEvent: OnListener<[NEvent<CustomElement, unknown, CustomEvent>]>;
    static offEvent: OffListener;
    static onEventDefault: OnListener<
      [NEvent<unknown, CustomElement, CustomEvent>]
    >;
    static offEventDefault: OffListener;
    static define: typeof NInternal.define;
    static getPropConfig: (
      name: string
    ) => OptsPropConfig | PropConfig | undefined;
  }
  return null as unknown as NLifecycleReturn & Include;
}
