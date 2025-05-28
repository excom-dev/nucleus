import NElement from "./nucleus-element";
import NInternal from "./nucleus-internal";
import type {
  Config,
  GuaranteedField,
  NullField,
  PickRootTag,
  PropConfig,
  PropTypeKey,
  PropTypeMap,
  Effector,
  NEvent,
  PropChangedData,
  StateWrapper,
  BaseState,
  CommonElementListenerSignatures,
  ChildPartialState,
  BaseNative,
  DefaultProps,
  AnyFunction,
} from "./nucleus-types";

interface DefaultCustomTypes {}

export const Nucleus = <
  CustomTypes extends DefaultCustomTypes = DefaultCustomTypes,
  CtrConfig extends Config = Config
>(
  config: CtrConfig
) => {
  // Config
  type Conf = typeof config;
  // Props
  type P = Conf["props"];
  type Props = Omit<
    {
      [Name in keyof P]: P[Name] extends PropTypeKey
        ? PropTypeMap[P[Name]]
        : P[Name] extends PropConfig
        ? PropTypeMap[P[Name]["type"]]
        : never;
    },
    keyof CustomTypes
  > &
    DefaultProps &
    CustomTypes;
  type _PropsWithoutEffectors = {
    [K in keyof Props as Props[K] extends AnyFunction
      ? never
      : K]: Props[K] extends AnyFunction ? never : Props[K];
  };
  type EffectorProps = {
    [K in keyof Props as Props[K] extends AnyFunction
      ? K
      : never]: Props[K] extends AnyFunction
      ? // include _CustomElement
        Effector<unknown[], RS>
      : never;
  };
  type PropEnum = keyof _PropsWithoutEffectors;
  type OneOrManyPropEnums = PropEnum | Array<PropEnum>;
  // Elements
  type RootElement = PickRootTag<Conf>;
  type PropsWithoutEffectors = _PropsWithoutEffectors & {
    root: BaseState<RootElement extends HTMLElement ? RootElement : never>;
  };
  type _CustomElement = NucleusElement &
    _PropsWithoutEffectors & {
      root: RootElement extends HTMLElement ? RootElement : never;
    };
  type CustomElement = _CustomElement & EffectorProps;

  // Attempting to improve type perf with BaseNative & BaseState<PropsWithoutEffectors>
  // instead of BaseState<CustomElement>
  type _BaseState = BaseNative & BaseState<PropsWithoutEffectors>;
  type _BottomOfState = StateWrapper<_BaseState & ChildPartialState<PropsWithoutEffectors>>;
  type _StateWithoutListeners = _BaseState &
    ChildPartialState<PropsWithoutEffectors, _BottomOfState>;
  type RSWithoutListeners = StateWrapper<_StateWithoutListeners>;
  type TopLevelListeners = CommonElementListenerSignatures<
    _CustomElement,
    _BottomOfState
  >;
  type RS = StateWrapper<_StateWithoutListeners & TopLevelListeners>;

  type NLifecycleReturn = typeof NucleusType;
  type OnConstructed = (
    fn: Effector<[CustomElement], RS & Partial<EffectorProps>>
  ) => NLifecycleReturn;
  type OnLifecycle = (fn: Effector<[CustomElement], RS>) => NLifecycleReturn;
  type OffLifecycle = AnyFunction<any[], NLifecycleReturn>;
  type OffProp = (
    names: OneOrManyPropEnums,
    fn: AnyFunction
  ) => NLifecycleReturn;
  // TS constraint below checks if names is a single string, so it can guarantee that the callback will receive that non-nullable field
  type OnPropSet = <Name extends OneOrManyPropEnums>(
    names: Name,
    fn: Effector<
      [
        Name extends PropEnum
          ? GuaranteedField<CustomElement, Name>
          : CustomElement,
        PropChangedData
      ],
      RS
    >
  ) => NLifecycleReturn;
  type OnPropUnset = <Name extends OneOrManyPropEnums>(
    names: Name,
    fn: Effector<
      [
        Name extends PropEnum
          ? // TODO overriding this field to null doesn't work.
            NullField<CustomElement, Name>
          : CustomElement,
        PropChangedData
      ],
      RS
    >
  ) => NLifecycleReturn;
  type OnPropChanged = (
    names: OneOrManyPropEnums,
    fn: Effector<[CustomElement, PropChangedData], RS>
  ) => NLifecycleReturn;
  type OnListener<Args extends any[]> = (
    names: string | string[],
    fn: Effector<Args, RSWithoutListeners>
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
    static ReturnState: RS;
    static RootElement: RootElement;
    static Props: PropsWithoutEffectors;
    static PropEnum: PropEnum;
    // Actual properties
    static config: Conf;
    static CustomTypes: CustomTypes;
    static extend: <CT extends DefaultCustomTypes = CustomTypes, A extends Config = Conf>(
      conf: A
    ) => ReturnType<typeof Nucleus<CT, A>>;
    static onConstructed: OnConstructed;
    static offConstructed: OffLifecycle;
    static onConnected: OnLifecycle;
    static offConnected: OffLifecycle;
    static onAdopted: OnLifecycle;
    static offAdopted: OffLifecycle;
    static onPropSet: OnPropSet;
    static offPropSet: OffProp;
    static onPropUnset: OnPropUnset;
    static offPropUnset: OffProp;
    static onPropChanged: OnPropChanged;
    static offPropChanged: OffProp;
    static onDisconnected: OnLifecycle;
    static offDisconnected: OffLifecycle;
    static onBroadcast: OnListener<
      [CustomElement, NEvent<EventTarget, EventTarget, CustomEvent>]
    >;
    static offBroadcast: OffListener;
    static onEvent: OnListener<[NEvent<CustomElement, unknown, CustomEvent>]>;
    static offEvent: OffListener;
    static onEventDefault: OnListener<
      [NEvent<unknown, CustomElement, CustomEvent>]
    >;
    static offEventDefault: OffListener;
    static getPropsConfig: () => PropConfig[];
    static getPropConfig: (name: string) => PropConfig;
    static onConnectedCallbacks: typeof NucleusInternal.onConnectedCallbacks;
    static onConstructedCallbacks: typeof NucleusInternal.onConstructedCallbacks;
    static onAdoptedCallbacks: typeof NucleusInternal.onAdoptedCallbacks;
    static onPropSetCallbacks: typeof NucleusInternal.onPropSetCallbacks;
    static onPropUnsetCallbacks: typeof NucleusInternal.onPropUnsetCallbacks;
    static onPropChangedCallbacks: typeof NucleusInternal.onPropChangedCallbacks;
    static onDisconnectedCallbacks: typeof NucleusInternal.onDisconnectedCallbacks;
    static onBroadcastCallbacks: typeof NucleusInternal.onBroadcastCallbacks;
    static onEventCallbacks: typeof NucleusInternal.onEventCallbacks;
    static onEventDefaultCallbacks: typeof NucleusInternal.onEventDefaultCallbacks;
    static define: typeof NInternal.define;
    getAttrs: typeof NucleusInternal.prototype.getAttrs;
    setAttr: typeof NucleusInternal.prototype.setAttr;
    getProp: typeof NucleusInternal.prototype.getProp;
    setProp: typeof NucleusInternal.prototype.setProp;
  }

  // Nucleus init
  class NucleusElement extends NElement {}
  class NucleusInternal extends NInternal {}
  NucleusInternal.setup(config, NucleusElement);

  // default prop behavior
  NucleusInternal.onPropSet("data", () => ({
    emit: ["nucleus-provision"],
  }));

  return NucleusInternal as unknown as NLifecycleReturn;
};

if (import.meta.env.DEV) {
  // @ts-ignore
  window.Nucleus = Nucleus;
}
