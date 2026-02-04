import type { BROADCAST_CHANNEL } from "../common-element";
import type {
  PropTypeKey,
  OptsPropConfig,
  OptsConfig,
  MapPropType,
  PropConfig,
  NEvent,
  BuiltConfig,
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

export type UnwrapPromise<T> = T extends Promise<infer U> ? U : T;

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

export type BuildProps<P extends PropsConfigObj, CT> = CT extends {}
  ? Omit<ElementProps<P>, keyof CT> & CT
  : ElementProps<P>;

declare const __customElement: unique symbol;

export type CustomElement<Props> = TNucleusElement &
  Props & { readonly [__customElement]?: Props };

export interface ElementBuilder<
  Conf extends OptsConfig,
  CT,
  Props = BuildProps<Conf["props"], CT>,
  CE = CustomElement<Props>,
> {
  CustomElement: CE;
  Props: Props;
  Config: Conf;
  CustomTypes: CT;
  builtConfig: BuiltConfig;
  defineMethods: <
    FnObj extends Record<string, Effector<CE, Effect<Props>>>,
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
  ) => ElementBuilder<Conf, CT & MethodSignatures>;
  onConstructed(fn: Effector<CE, Effect<Props>>): this;
  offConstructed(fn: AnyFunction): this;
  onConnected(fn: Effector<CE, Effect<Props>>): this;
  offConnected(fn: AnyFunction): this;
  onDisconnected(fn: Effector<CE, Effect<Props>>): this;
  offDisconnected(fn: AnyFunction): this;
  onAdopted(fn: Effector<CE, Effect<Props>>): this;
  offAdopted(fn: AnyFunction): this;
  onError(fn: Effector<CE, Effect<Props>, [Error]>): this;
  offError(fn: AnyFunction): this;
  onPropSet<Name extends keyof Props & keyof CE>(
    name: Name,
    fn: Effector<GuaranteedField<CE, Name>, Effect<Props>, [Partial<Props>]>,
  ): this;
  offPropSet(name: keyof Props, fn: AnyFunction): this;
  onPropUnset<Name extends keyof Props & keyof CE>(
    name: Name,
    fn: Effector<NullField<CE, Name>, Effect<Props>, [Partial<Props>]>,
  ): this;
  offPropUnset(name: keyof Props, fn: AnyFunction): this;
  onPropChanged(
    name: keyof Props | (keyof Props)[],
    fn: Effector<CE, Effect<Props>, [Partial<Props>]>,
  ): this;
  offPropChanged(name: keyof Props, fn: AnyFunction): this;
  onEffect(
    name: (keyof Props)[],
    fn: Effector<CE, Effect<Props>, [Partial<Props>]>,
  ): this;
  offEffect(name: (keyof Props)[], fn: AnyFunction): this;
  onPromiseResolved<Name extends keyof Props>(
    name: Name,
    fn: Effector<CE, Effect<Props>, [Record<Name, UnwrapPromise<Props[Name]>>]>,
  ): this;
  offPromiseResolved(name: keyof Props, fn: AnyFunction): this;
  onPromiseRejected<Name extends keyof Props>(
    name: Name,
    fn: Effector<CE, Effect<Props>, [Record<Name, Error>]>,
  ): this;
  offPromiseRejected(name: keyof Props, fn: AnyFunction): this;
  onPromiseCancelled(
    name: keyof Props,
    fn: Effector<CE, Effect<Props>, [Partial<Props>]>,
  ): this;
  offPromiseCancelled(name: keyof Props, fn: AnyFunction): this;
  onBroadcast(
    name: string,
    fn: Effector<
      CE,
      Effect<Props>,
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
    fn: Effector<CE, Effect<Props>, [NEvent<CE, Element | null, CustomEvent>]>,
  ): this;
  offEvent(name: string, fn: AnyFunction): this;
  onEventDefault(
    name: string,
    fn: Effector<CE, Effect<Props>, [NEvent<Element | null, CE, CustomEvent>]>,
  ): this;
  offEventDefault(name: string, fn: AnyFunction): this;
  define: typeof TNucleusInternal.define;
  getPropConfig: (input: {
    prop?: string;
    attr?: string;
  }) => PropConfig | undefined;
}
