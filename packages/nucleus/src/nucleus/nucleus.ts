import NElement from "./nucleus-element";
import NInternal from "./nucleus-internal";
import type {
  AnyFunction,
  BaseNative,
  BaseState,
  BuiltPropConfig,
  ChildPartialState,
  CommonElementListenerSignatures,
  DefaultProps,
  Effector,
  GuaranteedField,
  IgnoredStateValues,
  NEvent,
  NullField,
  OptsConfig,
  OptsPropConfig,
  PickRenderRootTag,
  PropTypeKey,
  PropTypeMap,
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
  type EffectorProps = {
    [K in keyof Props as Props[K] extends AnyFunction ? K : never]: Effector<
      unknown[],
      RS
    >;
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
  type _CustomElement = NucleusElement &
    _PropsWithoutEffectors & {
      renderRoot: RenderRootElement extends HTMLElement
        ? RenderRootElement
        : never;
    };
  type CustomElement = _CustomElement & EffectorProps;

  // Attempting to improve type perf with BaseNative & BaseState<PropsWithoutEffectors>
  // instead of BaseState<CustomElement>
  type _BaseState = BaseNative & BaseState<PropsWithoutEffectors>;
  type _BottomOfState =
    | IgnoredStateValues
    | (_BaseState & ChildPartialState<PropsWithoutEffectors>);
  type _StateWithoutListeners = _BaseState &
    ChildPartialState<PropsWithoutEffectors, _BottomOfState>;
  type RSWithoutListeners = IgnoredStateValues | _StateWithoutListeners;
  type TopLevelListeners = CommonElementListenerSignatures<
    _CustomElement,
    _BottomOfState
  >;
  type RS = IgnoredStateValues | (_StateWithoutListeners & TopLevelListeners);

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
        Partial<PropsWithoutEffectors>
      ],
      RS
    >
  ) => NLifecycleReturn;
  type OnPropUnset = <Name extends OneOrManyPropEnums>(
    names: Name,
    fn: Effector<
      [
        Name extends PropEnum ? NullField<CustomElement, Name> : CustomElement,
        Partial<PropsWithoutEffectors>
      ],
      RS
    >
  ) => NLifecycleReturn;
  type OnEffect = (
    names: OneOrManyPropEnums,
    fn: Effector<[CustomElement, Partial<PropsWithoutEffectors>], RS>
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
    static RenderRootElement: RenderRootElement;
    static Props: PropsWithoutEffectors;
    static PropEnum: PropEnum;
    // Actual properties
    static optsConfig: Conf;
    static CustomTypes: CustomTypes;
    static extend: <
      CT extends DefaultCustomTypes = CustomTypes,
      A extends OptsConfig = Conf
    >(
      conf: A
    ) => ReturnType<typeof Nucleus<CT, Conf & A>>;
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
      [CustomElement, NEvent<EventTarget, EventTarget, CustomEvent>]
    >;
    static offBroadcast: OffListener;
    static onEvent: OnListener<
      [CustomElement, NEvent<CustomElement, unknown, CustomEvent>]
    >;
    static offEvent: OffListener;
    static onEventDefault: OnListener<
      [CustomElement, NEvent<unknown, CustomElement, CustomEvent>]
    >;
    static offEventDefault: OffListener;
    static connectedCallbacks: typeof NucleusInternal.builtConfig.lifecycles.connectedCallbacks;
    static constructedCallbacks: typeof NucleusInternal.builtConfig.lifecycles.constructedCallbacks;
    static adoptedCallbacks: typeof NucleusInternal.builtConfig.lifecycles.adoptedCallbacks;
    static disconnectedCallbacks: typeof NucleusInternal.builtConfig.lifecycles.disconnectedCallbacks;
    static propSetCallbacks: typeof NucleusInternal.builtConfig.lifecycles.propSetCallbacks;
    static propUnsetCallbacks: typeof NucleusInternal.builtConfig.lifecycles.propUnsetCallbacks;
    static propChangedCallbacks: typeof NucleusInternal.builtConfig.lifecycles.propChangedCallbacks;
    static promiseResolvedCallbacks: typeof NucleusInternal.builtConfig.lifecycles.promiseResolvedCallbacks;
    static promiseRejectedCallbacks: typeof NucleusInternal.builtConfig.lifecycles.promiseRejectedCallbacks;
    static promiseCancelledCallbacks: typeof NucleusInternal.builtConfig.lifecycles.promiseCancelledCallbacks;
    static broadcastCallbacks: typeof NucleusInternal.builtConfig.lifecycles.broadcastCallbacks;
    static eventCallbacks: typeof NucleusInternal.builtConfig.lifecycles.eventCallbacks;
    static eventDefaultCallbacks: typeof NucleusInternal.builtConfig.lifecycles.eventDefaultCallbacks;
    static define: typeof NInternal.define;
    static getPropConfig: (
      name: string
    ) => OptsPropConfig | BuiltPropConfig | undefined;
  }

  // Nucleus init
  class NucleusElement extends NElement {}
  class NucleusInternal extends NInternal {}
  NucleusInternal.setup(optsConfig, NucleusElement);

  return NucleusInternal as unknown as NLifecycleReturn;
};

if (import.meta.env.DEV) {
  // @ts-ignore TODO remove eventually
  window.Nucleus = Nucleus;
}
