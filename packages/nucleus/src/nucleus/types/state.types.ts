import type NucleusElement from "../nucleus-element";
import {
  OptsConfig,
  TCommonElementListeners,
  TCommonElementOther,
} from "./element.types";
import { AnyFunction, GuaranteedFields, Obj } from "./shared.types";
import type { TIGNORED_STATE_VALUES } from "../constants";

type _CommonElementListenerSignatures<El = unknown, RS = {}> = Partial<{
  [Key in keyof TCommonElementListeners<El, RS>]:
    | IgnoredStateValues
    | Parameters<TCommonElementListeners<El, RS>[Key]>;
}>;
export interface CommonElementListenerSignatures<El = unknown, RS = {}>
  extends _CommonElementListenerSignatures<El, RS> {}

type _CommonElementOtherSignatures<El = unknown> = Partial<{
  [Key in keyof TCommonElementOther<El>]?:
    | IgnoredStateValues
    | Parameters<TCommonElementOther<El>[Key]>;
}>;
interface CommonElementOtherSignatures<El = unknown>
  extends _CommonElementOtherSignatures<El> {}

// TODO would be nice to figure out how this can be an interface too, for simpler type debugging
type FnSignatures<El> = {
  [Key in keyof El as El[Key] extends AnyFunction
    ? Key
    : never]: El[Key] extends AnyFunction
    ? IgnoredStateValues | Parameters<El[Key]>
    : never;
};

interface MetaProps {
  returns?: unknown;
}

// BaseState
export type BaseState<El> = CommonElementOtherSignatures<El> &
  MetaProps & {
    // short circuit if the property is never
    [Key in keyof El as El[Key] extends never | HTMLElement
      ? never
      : Key]?: Key extends keyof FnSignatures<El> // if the property is a function on the element itself
      ? FnSignatures<El>[Key]
      : // all other properties, pull from the element itself
        El[Key];
  };

export type ChildPartialState<
  CE,
  BottomOfState = never,
  C = GuaranteedFields<CE>
> = {
  [Key in keyof C as C[Key] extends HTMLElement ? Key : never]?:
    | (C[Key] extends HTMLElement
        ? BaseState<C[Key]> &
            (BottomOfState extends never
              ? {}
              : CommonElementListenerSignatures<C[Key]>)
        : never)
    | C[Key]
    | null;
};

export type BaseNative = BaseState<HTMLElement>;

export type IgnoredStateValues = TIGNORED_STATE_VALUES;

export type ReturnState<
  CustomElement extends NucleusElement,
  _BaseState = BaseState<CustomElement>,
  _ChildPartialState = ChildPartialState<CustomElement>,
  _BottomOfState = IgnoredStateValues | (_BaseState & _ChildPartialState),
  _StateWithoutListeners = _BaseState &
    ChildPartialState<CustomElement, _BottomOfState>,
  RS =
    | IgnoredStateValues
    | (_StateWithoutListeners &
        CommonElementListenerSignatures<CustomElement, _BottomOfState>)
> = RS;

type DiffStates<AttemptedState, ExpectedState> =
  // TODO
  ExpectedState;

type DetermineReturnType<AttemptedState, ExpectedState> =
  // AttemptedState is the state the developer is returning from their function
  // ExpectedState is the state the CustomElement expects to receive, based on its config, lifecycle, etc
  AttemptedState extends Array<Obj>
    ? Array<DiffStates<AttemptedState[number], ExpectedState>>
    : AttemptedState extends Obj
    ? DiffStates<AttemptedState, ExpectedState>
    : never;

export type RS<
  Props,
  _BaseState = BaseNative & BaseState<Props>,
  _BottomOfState = IgnoredStateValues | (_BaseState & ChildPartialState<Props>),
  _StateWithoutListeners = _BaseState &
    ChildPartialState<Props, _BottomOfState>,
  TopLevelListeners = CommonElementListenerSignatures<Props, _BottomOfState>
> = IgnoredStateValues | (_StateWithoutListeners & TopLevelListeners);

export type Effector<
  Props,
  Element,
  CustomArgs extends any[] = any[],
  R = RS<Props>,
  T extends AnyFunction = AnyFunction
  // magical
> = T extends (element: Element, ...args: CustomArgs) => infer X
  ? (element: Element, ...args: CustomArgs) => DetermineReturnType<X, R>
  : never;

type CA = unknown[] | void

export type Effector2<
  El = any,
  R = {},
  CustomArgs extends CA = void
  // either pass CustomArgs or we will infer it
> = AnyFunction extends (element: any, ...args: infer _CustomArgs) => infer X
  ? (
      element: El,
      ...args: CustomArgs extends void ? _CustomArgs : CustomArgs
    ) => DetermineReturnType<X, R>
  : never;

export interface EffectorOptions<
  PreValidator = (...args: any) => false | unknown[],
  PostValidator = (...args: any) => boolean
> {
  processAfterSyncHandlers?: boolean;
  omitElementArg?: boolean;
  validateArgs?: PreValidator;
  validateInstruction?: PostValidator;
}
