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
  ReturnState,
  FunctionalMutator,
  NEvent,
  PropChangedData,
  StateWrapper,
  PartialState,
  CommonElementListenerSignatures,
  ChildPartialState,
} from "./nucleus-types";

type _PartialNative = PartialState<HTMLElement>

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
    CtrCustomTypes;
  type PropEnum = keyof Props;
  type OneOrManyPropEnums = PropEnum | Array<PropEnum>;
  // Elements
  type MirrorElement = PickMirrorTag<Conf>;
  type AllProps = Props & {
    mirror: MirrorElement extends HTMLElement ? MirrorElement : never;
  }
  type CustomElement = NucleusElement & AllProps;

  // Attempting to improve type perf with _PartialNative & PartialState<AllProps>
  // instead of PartialState<CustomElement>
  type _PartialState = _PartialNative & PartialState<AllProps>;
  type _ChildPartialState = ChildPartialState<AllProps>;
  type _BottomOfState = StateWrapper<_PartialState & _ChildPartialState>;
  type _StateWithoutListeners = _PartialState &
    ChildPartialState<AllProps, _BottomOfState>;
  type RSWithoutListeners = StateWrapper<_StateWithoutListeners>;
  type RS = StateWrapper<
    _StateWithoutListeners &
      CommonElementListenerSignatures<CustomElement, _BottomOfState>
  >;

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
  type CurrentTargetEventEffector = FunctionalMutator<
    RSWithoutListeners,
    [NEvent<CustomElement, unknown, CustomEvent>]
  >;
  type TargetEventEffector = FunctionalMutator<
    RSWithoutListeners,
    [NEvent<unknown, CustomElement, CustomEvent>]
  >;

  // export types
  abstract class NucleusType {
    // TS Export
    static CustomElement: CustomElement;
    // For debugging
    static ReturnState: RS;
    static MirrorElement: MirrorElement;
    static Props: Props;
    static PropEnum: PropEnum;
    static CurrentTargetEventEffector: CurrentTargetEventEffector;
    static TargetEventEffector: TargetEventEffector;
    // Actual properties
    static config: Config;
    static extend: <CT extends DefaultCustomTypes, A extends CtrConfig>(
      conf: A
    ) => typeof Nucleus<CT, A>;
    static onConstructed: (fn: LifecycleCb) => typeof NucleusType;
    static offConstructed: (fn: LifecycleCb) => typeof NucleusType;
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

  return NucleusInternal as unknown as typeof NucleusType;
};
