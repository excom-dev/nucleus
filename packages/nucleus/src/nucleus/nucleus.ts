import * as DOM from "../common/dom";
import {
  default as NElement,
  default as NucleusElement,
} from "./nucleus-element";
import NInternal from "./nucleus-internal";
import type {
  AnyFunction,
  DefaultProps,
  Effector,
  GuaranteedField,
  NEvent,
  NullField,
  OptsConfig,
  OptsPropConfig,
  PickRenderRootTag,
  PropConfig,
  MapPropType,
  Constructor,
  RS,
} from "./types";
import { compose } from "./utils/element";

export const Nucleus = <
  _CustomTypes,
  _OptsConfig extends OptsConfig = OptsConfig
>(
  optsConfig: _OptsConfig
) => {
  type CustomTypes = _CustomTypes extends {} ? _CustomTypes : {};
  // OptsConfig
  type Conf = typeof optsConfig;
  // Props
  type P = Conf["props"];
  type Props = Omit<
    {
      [Name in keyof P]: P[Name] extends OptsPropConfig
        ? P[Name]["type"] extends Constructor
          ? P[Name]["defaultValue"] extends Function
            ? MapPropType<P[Name]["type"], P[Name]["defaultValue"]>
            : MapPropType<P[Name]["type"]>
          : never
        : P[Name] extends Constructor
        ? MapPropType<P[Name]>
        : never;
    },
    keyof CustomTypes
  > &
    DefaultProps &
    CustomTypes;
  // Elements

  // Nucleus init
  class NucleusElement extends NElement {}
  class NucleusInternal extends NInternal {}
  NucleusInternal.setup(optsConfig, NucleusElement);

  type RenderRootElement = PickRenderRootTag<Conf>;
  type RenderRoot = RenderRootElement extends HTMLElement
    ? RenderRootElement
    : never;
  type NLifecycleReturn = ReturnType<
    typeof returnType<
      CustomTypes,
      Props & {
        renderRoot: RenderRoot;
      },
      Conf
    >
  >;

  return NucleusInternal as unknown as NLifecycleReturn;
};

Nucleus.DOM = DOM;
Nucleus.compose = compose;

if (import.meta.env.DEV) {
  // @ts-ignore TODO remove eventually
  window.Nucleus = Nucleus;
}

function returnType<CustomTypes, Props, Conf>() {
  // Attempting to improve type perf with BaseNative & BaseState<PropsWithoutEffectors>
  // instead of BaseState<CustomElement>
  type CustomElement = NucleusElement & Props;
  type ReturnState = RS<Props>;
  type PropEnum = keyof Props;
  type OneOrManyPropEnums = PropEnum | Array<PropEnum>;
  type NLifecycleReturn = typeof NucleusType;
  type OnConstructed = (
    fn: Effector<CustomElement, ReturnState>
  ) => NLifecycleReturn;
  type OnLifecycle = (
    fn: Effector<CustomElement, ReturnState>
  ) => NLifecycleReturn;
  type OffLifecycle = AnyFunction<any[], NLifecycleReturn>;
  type OffProp = (
    names: OneOrManyPropEnums,
    fn: AnyFunction
  ) => NLifecycleReturn;
  // TS constraint below checks if names is a single string, so it can guarantee that the callback will receive that non-nullable field
  type OnPropSet = <Name extends OneOrManyPropEnums>(
    names: Name,
    fn: Effector<
      Name extends PropEnum
        ? GuaranteedField<CustomElement, Name>
        : CustomElement,
      ReturnState,
      [Partial<Props>]
    >
  ) => NLifecycleReturn;
  type OnPropUnset = <Name extends OneOrManyPropEnums>(
    names: Name,
    fn: Effector<
      Name extends PropEnum ? NullField<CustomElement, Name> : CustomElement,
      ReturnState,
      [Partial<Props>]
    >
  ) => NLifecycleReturn;
  type OnEffect = (
    names: OneOrManyPropEnums,
    fn: Effector<CustomElement, ReturnState, [Partial<Props>]>
  ) => NLifecycleReturn;
  type OnListener<Args extends any[]> = (
    names: string | string[],
    fn: Effector<CustomElement, ReturnState, Args>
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
    static ReturnState: ReturnState;
    static Props: Props;
    static Config: Conf;
    static PropEnum: PropEnum;
    static CustomTypes: CustomTypes;
    static defineMethods: <
      FnObj extends Record<string, Effector<CustomElement, ReturnState>>,
      EffectorSignatures = {
        [Name in keyof FnObj]: <
          RestArgs extends any[] = Parameters<FnObj[Name]> extends [
            any,
            ...infer Rest
          ]
            ? Rest
            : never
        >(
          ...args: RestArgs
        ) => ReturnType<FnObj[Name]> extends { returns: infer T } ? T : never;
      }
    >(
      methods: FnObj
    ) => ReturnType<
      typeof returnType<CustomTypes & EffectorSignatures, Props & EffectorSignatures, Conf>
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
    static getPropConfig: (input: {
      prop?: string;
      attr?: string;
    }) => PropConfig | undefined;
  }
  return null as unknown as NLifecycleReturn;
}
