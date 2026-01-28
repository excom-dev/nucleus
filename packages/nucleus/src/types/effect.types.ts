import { TCommonElementListeners, TCommonElementOther } from "./element.types";
import { AnyFunction, GuaranteedFields, Obj } from "./shared.types";
import type { IgnoredEffectorResult } from "../constants";

type _CommonElementListenerSignatures = {
  [Key in keyof TCommonElementListeners]?:
    | Parameters<TCommonElementListeners[Key]>
    | IgnoredEffectorResult;
};
export interface CommonElementListenerSignatures extends _CommonElementListenerSignatures {}

type _CommonElementOtherSignatures = {
  [Key in keyof TCommonElementOther]?:
    | Parameters<TCommonElementOther[Key]>
    | IgnoredEffectorResult;
};

// This type MUST be exported to allow the compiler to allow proper d.ts compilation by other packages
export interface CommonElementOtherSignatures extends _CommonElementOtherSignatures {}

// This type MUST be exported to allow the compiler to allow proper d.ts compilation by other packages
export interface MetaProps {
  returns?: unknown;
}

// BaseEffect
export type BaseEffect<Props> = CommonElementOtherSignatures &
  MetaProps &
  Partial<Props>;

export type ChildEffect<
  Props,
  BottomOfEffect = never,
  C = GuaranteedFields<Props>,
> = {
  [Key in keyof C as C[Key] extends HTMLElement ? Key : never]?:
    | (C[Key] extends HTMLElement
        ? BaseEffect<C[Key]> &
            (BottomOfEffect extends never
              ? {}
              : CommonElementListenerSignatures)
        : never)
    | C[Key]
    | null;
};

export type BaseNative = BaseEffect<HTMLElement>;
export type Effect<
  Props,
  // _BaseEffect = BaseNative & BaseEffect<Props>,
  _BaseEffect = BaseNative & BaseEffect<Props>,
  // _BottomOfEffect = _BaseEffect & ChildEffect<Props>,
  // _EffectWithoutListeners = _BaseEffect & ChildEffect<Props, _BottomOfEffect>,
  _EffectWithoutListeners = _BaseEffect,
  TopLevelListeners = CommonElementListenerSignatures,
> = (_EffectWithoutListeners & TopLevelListeners) | IgnoredEffectorResult;
// @ts-ignore WIP
type ValidateEffect<ResultObject, EffectSpec> = EffectSpec;
// {
//   [Key in keyof ResultObject]: Key extends keyof EffectSpec
//     ? EffectSpec[Key]
//     : never;
// };
// ResultObject is the effect the developer is returning from their function
// EffectSpec is the full possible effect the CustomElement expects to receive, based on its config, lifecycle, etc
// : ResultObject extends IgnoredEffectorResult
// ? IgnoredEffectorResult
// @ts-ignore WIP
type ValidateEffectorResult<Result, EffectSpec> =
  Result extends Array<Obj>
    ? Array<ValidateEffect<Result[number], EffectSpec>>
    : Result extends Obj
      ? ValidateEffect<Result, EffectSpec>
      : never;
type CA = unknown[] | void;

export type Effector<
  El = any,
  // @ts-ignore WIP
  EffectSpec = {},
  CustomArgs extends CA = void,
  // either pass CustomArgs or we will infer it
> = AnyFunction extends (
  element: any,
  ...args: infer _CustomArgs
  // @ts-ignore WIP
) => infer Result
  ? (
      element: El,
      ...args: CustomArgs extends void ? _CustomArgs : CustomArgs
    ) => any // todo replace with below
    // ValidateEffectorResult<Result, EffectSpec>
  : never;

export interface EffectorOptions<
  InputValidator = (...args: any) => false | unknown[],
  OutputValidator = (...args: any) => boolean,
> {
  delayNextTask?: boolean;
  validateInput?: InputValidator;
  validateOutput?: OutputValidator;
}
