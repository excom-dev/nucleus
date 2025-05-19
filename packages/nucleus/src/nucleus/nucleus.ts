import NElement from "./nucleus-element";
import NInternal from "./nucleus-internal";
import type {
  Config,
  GuaranteedField,
  NullField,
  PickMirrorTag,
  PropConfig,
  PropConstructor,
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
} from "./nucleus-types";

interface DefaultCustomTypes {}

export const Nucleus = <
  CtrCustomTypes extends DefaultCustomTypes = DefaultCustomTypes,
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
      [Name in keyof P]: P[Name] extends PropConstructor
        ? PropTypeMap[P[Name]]
        : P[Name] extends PropConfig
        ? PropTypeMap[P[Name]["type"]]
        : never;
    },
    keyof CtrCustomTypes
  > &
    DefaultProps &
    CtrCustomTypes;
  type PropsWithoutEffectors = {
    [K in keyof Props as Props[K] extends Effector
      ? never
      : K]?: Props[K] extends Effector ? never : Props[K];
  };
  type EffectorProps = {
    [K in keyof Props as Props[K] extends Effector
      ? K
      : never]?: Props[K] extends Effector
      ? // include _CustomElement
        Effector<RS, [...unknown[]]>
      : never;
  };
  type PropEnum = keyof PropsWithoutEffectors;
  type OneOrManyPropEnums = PropEnum | Array<PropEnum>;
  // Elements
  type MirrorElement = PickMirrorTag<Conf>;
  type AllProps = PropsWithoutEffectors & {
    mirror?: BaseState<
      MirrorElement extends HTMLElement ? MirrorElement : never
    >;
  };
  type _CustomElement = NucleusElement &
    PropsWithoutEffectors & {
      mirror: MirrorElement extends HTMLElement ? MirrorElement : never;
    };
  type CustomElement = _CustomElement & EffectorProps;

  // Attempting to improve type perf with BaseNative & BaseState<AllProps>
  // instead of BaseState<CustomElement>
  type _BaseState = BaseNative & BaseState<AllProps>;
  type _BottomOfState = StateWrapper<_BaseState & ChildPartialState<AllProps>>;
  type _StateWithoutListeners = _BaseState &
    ChildPartialState<AllProps, _BottomOfState>;
  type RSWithoutListeners = StateWrapper<_StateWithoutListeners>;
  type TopLevelListeners = CommonElementListenerSignatures<
    _CustomElement,
    _BottomOfState
  >;
  type RS = StateWrapper<_StateWithoutListeners & TopLevelListeners>;

  type ConstructorLifecycleCb = (
    element: CustomElement
  ) => RS & Partial<EffectorProps>;
  type LifecycleCb = (element: CustomElement) => RS;
  type PropSetCb = (element: CustomElement, changeData: PropChangedData) => RS;
  type PropUnsetCb = (
    element: CustomElement,
    changeData: PropChangedData
  ) => RS;
  type PropChangedCb = (
    element: CustomElement,
    changeData: PropChangedData
  ) => RS;
  type BroadcastEventEffector = Effector<
    RSWithoutListeners,
    [CustomElement, NEvent<EventTarget, EventTarget, CustomEvent>]
  >;
  type CurrentTargetEventEffector = Effector<
    RSWithoutListeners,
    [NEvent<CustomElement, unknown, CustomEvent>]
  >;
  type TargetEventEffector = Effector<
    RSWithoutListeners,
    [NEvent<unknown, CustomElement, CustomEvent>]
  >;

  // export types
  abstract class NucleusType {
    // TS Export
    static Element: CustomElement;
    // For debugging
    static ReturnState: RS;
    static MirrorElement: MirrorElement;
    static Props: AllProps;
    static PropEnum: PropEnum;
    static TopLevelListeners: TopLevelListeners;
    static CurrentTargetEventEffector: CurrentTargetEventEffector;
    static TargetEventEffector: TargetEventEffector;
    // Actual properties
    static config: Config;
    static extend: <CT extends DefaultCustomTypes, A extends Config>(
      conf: A
    ) => ReturnType<typeof Nucleus<CT, A>>;
    static onConstructed: (fn: ConstructorLifecycleCb) => typeof NucleusType;
    static offConstructed: (fn: ConstructorLifecycleCb) => typeof NucleusType;
    // attempts to infer the type of the callback. none work
    // fn: T extends _LifecycleCb ? T : _LifecycleCb
    // fn: _LifecycleCb extends infer U ? U : _LifecycleCb
    // fn: any extends infer U ? U extends _LifecycleCb ? U : _LifecycleCb : _LifecycleCb
    static onConnected: (fn: LifecycleCb) => typeof NucleusType;
    static offConnected: (fn: LifecycleCb) => typeof NucleusType;
    static onAdopted: (fn: LifecycleCb) => typeof NucleusType;
    static offAdopted: (fn: LifecycleCb) => typeof NucleusType;
    // TS constraint below checks if names is a single string, so it can guarantee that the callback will receive that non-nullable field
    static onPropSet: <Name extends OneOrManyPropEnums>(
      names: Name,
      fn: (
        element: Name extends PropEnum
          ? GuaranteedField<CustomElement, Name>
          : CustomElement,
        changeData: PropChangedData
      ) => RS
    ) => typeof NucleusType;
    static offPropSet: (
      names: OneOrManyPropEnums,
      fn: PropSetCb
    ) => typeof NucleusType;
    static onPropUnset: <Name extends OneOrManyPropEnums>(
      names: Name,
      fn: (
        element: Name extends PropEnum
          ? // TODO overriding this field to null doesn't work.
            NullField<CustomElement, Name>
          : CustomElement,
        changeData: PropChangedData
      ) => RS
    ) => typeof NucleusType;
    static offPropUnset: (
      names: OneOrManyPropEnums,
      fn: PropUnsetCb
    ) => typeof NucleusType;
    static onPropChanged: (
      names: OneOrManyPropEnums,
      fn: PropChangedCb
    ) => typeof NucleusType;
    static offPropChanged: (
      names: OneOrManyPropEnums,
      fn: PropChangedCb
    ) => typeof NucleusType;
    static onDisconnected: (fn: LifecycleCb) => typeof NucleusType;
    static offDisconnected: (fn: LifecycleCb) => typeof NucleusType;
    static onBroadcast: (
      names: string | string[],
      fn: BroadcastEventEffector
    ) => typeof NucleusType;
    static offBroadcast: (
      names: string | string[],
      fn: CurrentTargetEventEffector
    ) => typeof NucleusType;
    static onEvent: (
      names: string | string[],
      fn: CurrentTargetEventEffector
    ) => typeof NucleusType;
    static offEvent: (
      names: string | string[],
      fn: CurrentTargetEventEffector
    ) => typeof NucleusType;
    static onEventDefault: (
      names: string | string[],
      fn: TargetEventEffector
    ) => typeof NucleusType;
    static offEventDefault: (
      names: string | string[],
      fn: TargetEventEffector
    ) => typeof NucleusType;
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

  return NucleusInternal as unknown as typeof NucleusType;
};

if (import.meta.env.DEV) {
  // @ts-ignore
  window.Nucleus = Nucleus;
}
