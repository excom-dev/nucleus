import type NucleusElement from "../nucleus-element";
import { TCommonElementListeners, TCommonElementOther } from "./element.types";
import { AnyFunction, GuaranteedFields, Obj } from "./shared.types";

type _CommonElementListenerSignatures<El = unknown, RS = {}> = Partial<{
  [Key in keyof TCommonElementListeners<El, RS>]: AllowFalsyState<
    Parameters<TCommonElementListeners<El, RS>[Key]>
  >;
}>;
export interface CommonElementListenerSignatures<El = unknown, RS = {}>
  extends _CommonElementListenerSignatures<El, RS> {}

type _CommonElementOtherSignatures<El = unknown> = Partial<{
  [Key in keyof TCommonElementOther<El>]?: AllowFalsyState<
    Parameters<TCommonElementOther<El>[Key]>
  >;
}>;
interface CommonElementOtherSignatures<El = unknown>
  extends _CommonElementOtherSignatures<El> {}

// TODO would be nice to figure out how this can be an interface too, for simpler type debugging
type NativeElementFnSignatures<El> = {
  [Key in keyof El as El[Key] extends AnyFunction
    ? Key
    : never]: El[Key] extends AnyFunction
    ? AllowFalsyState<Parameters<El[Key]>>
    : never;
};

type NucleusProperties = {
  style?: Partial<CSSStyleDeclaration>;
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
      : Key]?: Key extends keyof NucleusProperties // if native key is handled specially by `processStateMutation()`
      ? NucleusProperties[Key]
      : // if the property is a function on the element itself
      Key extends keyof NativeElementFnSignatures<El>
      ? NativeElementFnSignatures<El>[Key]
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

// WRAPPERS
export type AllowFalsyState<S> =
  | S
  | undefined
  | false
  | null
  | void
  | string
  | number;

export type ReturnState<
  CustomElement extends NucleusElement,
  _BaseState = BaseState<CustomElement>,
  _ChildPartialState = ChildPartialState<CustomElement>,
  _BottomOfState = AllowFalsyState<_BaseState & _ChildPartialState>,
  _StateWithoutListeners = _BaseState &
    ChildPartialState<CustomElement, _BottomOfState>,
  RS = AllowFalsyState<
    _StateWithoutListeners &
      CommonElementListenerSignatures<CustomElement, _BottomOfState>
  >
> = RS;

type DiffStates<AttemptedState, ExpectedState> =
  // TODO
  ExpectedState;

type DetermineReturnType<AttemptedState, ExpectedState> =
  // AttemptedState is the state the developer is returning from their function
  // ExpectedState is the state the CustomElement expects to receive, based on its config, lifecycle, etc
  AttemptedState extends Promise<infer Value>
    ? Promise<DiffStates<Value, ExpectedState>>
    : AttemptedState extends Array<Obj>
    ? Array<DiffStates<AttemptedState[number], ExpectedState>>
    : AttemptedState extends Obj
    ? DiffStates<AttemptedState, ExpectedState>
    : never;

export type Effector<
  Args extends any[] = any[],
  ExpectedState = {},
  T extends AnyFunction = AnyFunction
  // magical
> = T extends (...args: any) => infer X
  ? (...args: Args) => DetermineReturnType<X, ExpectedState>
  : never;
