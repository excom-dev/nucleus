import type { BROADCAST_CHANNEL } from "../common-element";
import type {
  PropTypeKey,
  OptsPropConfig,
  MapPropType,
  PropConfig,
  NEvent,
} from "./element.types";
import {
  AnyFunction,
  Constructor,
  GuaranteedField,
  NullField,
} from "./shared.types";
import type { NucleusInternal as TNucleusInternal } from "../nucleus-internal";
import type { NucleusElement as TNucleusElement } from "../nucleus-element";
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

export type CustomElement<Props> = TNucleusElement &
  Props & { readonly [__customElement]?: Props };

export type ElementCtor<Props> = new () => CustomElement<Props>;

export interface ElementBuilder<
  P extends PropsConfigObj,
  CT,
  Props = _PropsFromConfig<P, CT>,
  PropEnum = keyof Props,
  CE = CustomElement<Props>,
  EffectSpec = Effect<Props>,
> {
  Element: ElementCtor<Props>;
  Props: Props;
  defineMethods: <
    FnObj extends Record<string, Effector<CE, EffectSpec>>,
    MethodSignatures = {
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
    },
  >(
    methods: FnObj,
  ) => ElementBuilder<P, CT & MethodSignatures>;
  onConstructed(fn: Effector<CE, EffectSpec>): this;
  offConstructed(fn: AnyFunction): this;
  onConnected(fn: Effector<CE, EffectSpec>): this;
  offConnected(fn: AnyFunction): this;
  onDisconnected(fn: Effector<CE, EffectSpec>): this;
  offDisconnected(fn: AnyFunction): this;
  onAdopted(fn: Effector<CE, EffectSpec>): this;
  offAdopted(fn: AnyFunction): this;
  onError(fn: Effector<CE, EffectSpec, [Error]>): this;
  offError(fn: AnyFunction): this;
  onPropSet<Name extends keyof Props & keyof CE>(
    name: Name,
    fn: Effector<GuaranteedField<CE, Name>, EffectSpec, [Partial<Props>]>,
  ): this;
  offPropSet(name: PropEnum, fn: AnyFunction): this;
  onPropUnset<Name extends keyof Props & keyof CE>(
    name: Name,
    fn: Effector<NullField<CE, Name>, EffectSpec, [Partial<Props>]>,
  ): this;
  offPropUnset(name: PropEnum, fn: AnyFunction): this;
  onPropChanged(
    name: PropEnum | PropEnum[],
    fn: Effector<CE, EffectSpec, [Partial<Props>]>,
  ): this;
  offPropChanged(name: PropEnum, fn: AnyFunction): this;
  onEffect(
    name: PropEnum[],
    fn: Effector<CE, EffectSpec, [Partial<Props>]>,
  ): this;
  offEffect(name: PropEnum[], fn: AnyFunction): this;
  onPromiseResolved(
    name: PropEnum,
    fn: Effector<CE, EffectSpec, [Partial<Props>]>,
  ): this;
  offPromiseResolved(name: PropEnum, fn: AnyFunction): this;
  onPromiseRejected(
    name: PropEnum,
    fn: Effector<CE, EffectSpec, [Partial<Props>]>,
  ): this;
  offPromiseRejected(name: PropEnum, fn: AnyFunction): this;
  onPromiseCancelled(
    name: PropEnum,
    fn: Effector<CE, EffectSpec, [Partial<Props>]>,
  ): this;
  offPromiseCancelled(name: PropEnum, fn: AnyFunction): this;
  onBroadcast(
    name: string,
    fn: Effector<
      CE,
      EffectSpec,
      [
        NEvent<
          typeof BROADCAST_CHANNEL | null,
          typeof BROADCAST_CHANNEL,
          CustomEvent
        >,
      ]
    >,
  ): this;
  offBroadcast(name: string, fn: AnyFunction): this;
  onEvent(
    name: string,
    fn: Effector<CE, EffectSpec, [NEvent<CE, Element | null, CustomEvent>]>,
  ): this;
  offEvent(name: string, fn: AnyFunction): this;
  onEventDefault(
    name: string,
    fn: Effector<CE, EffectSpec, [NEvent<Element | null, CE, CustomEvent>]>,
  ): this;
  offEventDefault(name: string, fn: AnyFunction): this;
  define: typeof TNucleusInternal.define;
  getPropConfig: (input: {
    prop?: string;
    attr?: string;
  }) => PropConfig | undefined;
}
