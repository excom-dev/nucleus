import { camelToDash, isPrimitive } from "../common";
import NElement from "./nucleus-element";
import NInternal from "./nucleus-internal";
import type {
  Config,
  EventCb,
  EventDefaultCb,
  GuaranteedField,
  PickMirrorTag,
  LifecycleCb,
  NullField,
  PropChangedCb,
  PropConfig,
  PropConstructor,
  PropSetCb,
  PropTypeMap,
  PropUnsetCb,
  SubState,
  ReturnState
} from "./nucleus-types";
import { cloneCbStruct } from "./nucleus-utils";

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
  type CustomElement = NucleusElement & Props;
  type RS = ReturnState<CustomElement>

  class NucleusInternal extends NInternal {
    static onConnectedCallbacks = [];
    static onConstructedCallbacks = [];
    static onAdoptedCallbacks = [];
    static onPropSetCallbacks = {};
    static onPropUnsetCallbacks = {};
    static onPropChangedCallbacks = {};
    static onDisconnectedCallbacks = [];
    static onEventCallbacks = {};
    static onEventDefaultCallbacks = {};
    /* Static */
    static extend<CT extends DefaultCustomTypes, A extends CtrConfig>(conf: A) {
      // TODO: don't like that we're not cloning the callbacks themselves...
      // but given current design, we have to maintain a reference to the old callbacks for calling .off APIs
      return Object.assign(Nucleus<CT, A>(conf), {
        onConstructedCallbacks: cloneCbStruct(this.onConstructedCallbacks),
        onConnectedCallbacks: cloneCbStruct(this.onConnectedCallbacks),
        onAdoptedCallbacks: cloneCbStruct(this.onAdoptedCallbacks),
        onPropSetCallbacks: cloneCbStruct(this.onPropSetCallbacks),
        onPropUnsetCallbacks: cloneCbStruct(this.onPropUnsetCallbacks),
        onPropChangedCallbacks: cloneCbStruct(this.onPropChangedCallbacks),
        onDisconnectedCallbacks: cloneCbStruct(this.onDisconnectedCallbacks),
        onEventCallbacks: cloneCbStruct(this.onEventCallbacks),
        onEventDefaultCallbacks: cloneCbStruct(this.onEventDefaultCallbacks),
      });
    }
  }
  NucleusInternal.config = config;

  class NucleusElement extends NElement {
    static observedAttributes = Object.keys(NucleusInternal.config.props ?? {})
      .filter((t) => {
        const propConfig = NucleusInternal.getPropConfig(t);
        return (
          isPrimitive(propConfig.type) && propConfig.notify && propConfig.attr
        );
      })
      .map((p) => camelToDash(p));
    set mirror(value: MirrorElement) {
      this._n_.mirror = value;
      if (value) {
        this._n_.mirrorProps();
        this._n_.resolvePromise("mirror", value);
      } else {
        delete this._n_.promises.mirror;
        this._n_.initPromise("mirror");
      }
    }
    get mirror(): MirrorElement {
      return this._n_.mirror;
    }
    constructor() {
      super(NucleusInternal);
    }
  }
  NucleusInternal.elementConstructor = NucleusElement;

  abstract class NucleusTypes {
    // TS Export
    static Element: CustomElement;
    // For debugging
    static SubState: SubState<CustomElement>;
    static MirrorElement: MirrorElement;
    static Props: Props;
    static PropEnum: PropEnum;
    // Actual properties
    static config: Config;
    static onConstructed: (
      fn: LifecycleCb<CustomElement, RS>
    ) => typeof NucleusTypes;
    static offConstructed: (
      fn: LifecycleCb<CustomElement, RS>
    ) => typeof NucleusTypes;
    static onConnected: (fn: LifecycleCb<CustomElement, RS>) => typeof NucleusTypes;
    static offConnected: (
      fn: LifecycleCb<CustomElement, RS>
    ) => typeof NucleusTypes;
    static onAdopted: (fn: LifecycleCb<CustomElement, RS>) => typeof NucleusTypes;
    static offAdopted: (fn: LifecycleCb<CustomElement, RS>) => typeof NucleusTypes;
    // TS constraint below checks if names is a single string, so it can guarantee that the callback will receive that non-nullable field
    static onPropSet: <Name extends OneOrManyPropEnums>(
      names: Name,
      fn: PropSetCb<
        Name extends PropEnum
          ? GuaranteedField<CustomElement, Name>
          : CustomElement
      , RS>
    ) => typeof NucleusTypes;
    static offPropSet: (
      names: OneOrManyPropEnums,
      fn: PropSetCb<CustomElement, RS>
    ) => typeof NucleusTypes;
    static onPropUnset: <Name extends OneOrManyPropEnums>(
      names: Name,
      fn: PropUnsetCb<
        Name extends PropEnum
          ? // TODO overriding this field to null doesn't work.
            NullField<CustomElement, Name>
          : CustomElement,RS
      >
    ) => typeof NucleusTypes;
    static offPropUnset: (
      names: OneOrManyPropEnums,
      fn: PropUnsetCb<CustomElement, RS>
    ) => typeof NucleusTypes;
    static onPropChanged: (
      names: OneOrManyPropEnums,
      fn: PropChangedCb<CustomElement, RS>
    ) => typeof NucleusTypes;
    static offPropChanged: (
      names: OneOrManyPropEnums,
      fn: PropChangedCb<CustomElement, RS>
    ) => typeof NucleusTypes;
    static onDisconnected: (
      fn: LifecycleCb<CustomElement, RS>
    ) => typeof NucleusTypes;
    static offDisconnected: (
      fn: LifecycleCb<CustomElement, RS>
    ) => typeof NucleusTypes;
    static onEvent: (
      names: string | string[],
      fn: EventCb<CustomElement, RS>
    ) => typeof NucleusTypes;
    static offEvent: (
      names: string | string[],
      fn: EventCb<CustomElement, RS>
    ) => typeof NucleusTypes;
    static onEventDefault: (
      names: string | string[],
      fn: EventDefaultCb<CustomElement, RS>
    ) => typeof NucleusTypes;
    static offEventDefault: (
      names: string | string[],
      fn: EventDefaultCb<CustomElement, RS>
    ) => typeof NucleusTypes;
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
    static extend: typeof NucleusInternal.extend;
    static define: typeof NInternal.define;
    getAttrs: typeof NucleusInternal.prototype.getAttrs;
    setAttr: typeof NucleusInternal.prototype.setAttr;
    getProp: typeof NucleusInternal.prototype.getProp;
    setProp: typeof NucleusInternal.prototype.setProp;
  }

  return NucleusInternal as unknown as typeof NucleusTypes;
};
