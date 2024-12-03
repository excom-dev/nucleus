import NElement from "./nucleus-element";
import NInternal from "./nucleus-internal";
import type {
  Config,
  EventCb,
  EventDefaultCb,
  GuaranteedField,
  LifecycleCb,
  NullField,
  PickMirrorTag,
  PropChangedCb,
  PropConfig,
  PropConstructor,
  PropSetCb,
  PropTypeMap,
  PropUnsetCb,
  ReturnState,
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
    CtrCustomTypes;
  type PropEnum = keyof Props;
  type OneOrManyPropEnums = PropEnum | Array<PropEnum>;
  // Elements
  type MirrorElement = PickMirrorTag<Conf>;
  type CustomElement = NucleusElement &
    Props & {
      mirror: MirrorElement extends HTMLElement ? MirrorElement : never;
    };
  type RS = ReturnState<CustomElement>;

  // export types
  abstract class NucleusType {
    // TS Export
    static NucleusElement: CustomElement;
    // For debugging
    static ReturnState: RS;
    static MirrorElement: MirrorElement;
    static Props: Props;
    static PropEnum: PropEnum;
    // Actual properties
    static config: Config;
    static extend: <CT extends DefaultCustomTypes, A extends CtrConfig>(
      conf: A
    ) => typeof Nucleus<CT, A>;
    static onConstructed: (
      fn: LifecycleCb<CustomElement, RS>
    ) => typeof NucleusType;
    static offConstructed: (
      fn: LifecycleCb<CustomElement, RS>
    ) => typeof NucleusType;
    static onConnected: (
      fn: LifecycleCb<CustomElement, RS>
    ) => typeof NucleusType;
    static offConnected: (
      fn: LifecycleCb<CustomElement, RS>
    ) => typeof NucleusType;
    static onAdopted: (
      fn: LifecycleCb<CustomElement, RS>
    ) => typeof NucleusType;
    static offAdopted: (
      fn: LifecycleCb<CustomElement, RS>
    ) => typeof NucleusType;
    // TS constraint below checks if names is a single string, so it can guarantee that the callback will receive that non-nullable field
    static onPropSet: <Name extends OneOrManyPropEnums>(
      names: Name,
      fn: PropSetCb<
        Name extends PropEnum
          ? GuaranteedField<CustomElement, Name>
          : CustomElement,
        RS
      >
    ) => typeof NucleusType;
    static offPropSet: (
      names: OneOrManyPropEnums,
      fn: PropSetCb<CustomElement, RS>
    ) => typeof NucleusType;
    static onPropUnset: <Name extends OneOrManyPropEnums>(
      names: Name,
      fn: PropUnsetCb<
        Name extends PropEnum
          ? // TODO overriding this field to null doesn't work.
            NullField<CustomElement, Name>
          : CustomElement,
        RS
      >
    ) => typeof NucleusType;
    static offPropUnset: (
      names: OneOrManyPropEnums,
      fn: PropUnsetCb<CustomElement, RS>
    ) => typeof NucleusType;
    static onPropChanged: (
      names: OneOrManyPropEnums,
      fn: PropChangedCb<CustomElement, RS>
    ) => typeof NucleusType;
    static offPropChanged: (
      names: OneOrManyPropEnums,
      fn: PropChangedCb<CustomElement, RS>
    ) => typeof NucleusType;
    static onDisconnected: (
      fn: LifecycleCb<CustomElement, RS>
    ) => typeof NucleusType;
    static offDisconnected: (
      fn: LifecycleCb<CustomElement, RS>
    ) => typeof NucleusType;
    static onEvent: (
      names: string | string[],
      fn: EventCb<CustomElement, RS>
    ) => typeof NucleusType;
    static offEvent: (
      names: string | string[],
      fn: EventCb<CustomElement, RS>
    ) => typeof NucleusType;
    static onEventDefault: (
      names: string | string[],
      fn: EventDefaultCb<CustomElement, RS>
    ) => typeof NucleusType;
    static offEventDefault: (
      names: string | string[],
      fn: EventDefaultCb<CustomElement, RS>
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
