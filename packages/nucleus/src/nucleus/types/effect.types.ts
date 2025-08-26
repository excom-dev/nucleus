import { TCommonElementListeners, TCommonElementOther } from "./element.types";
import { AnyFunction, GuaranteedFields, Obj } from "./shared.types";
import type { TIGNORED_EFFECTOR_RESULT } from "../constants";

type _CommonElementListenerSignatures = {
  [Key in keyof TCommonElementListeners]?:
    | IgnoredEffectorResult
    | Parameters<TCommonElementListeners[Key]>;
};
export interface CommonElementListenerSignatures
  extends _CommonElementListenerSignatures {}

type _CommonElementOtherSignatures = {
  [Key in keyof TCommonElementOther]?:
    | IgnoredEffectorResult
    | Parameters<TCommonElementOther[Key]>;
};
interface CommonElementOtherSignatures extends _CommonElementOtherSignatures {}

// TODO would be nice to figure out how this can be an interface too, for simpler type debugging
type FnSignatures<El> = {
  [Key in keyof El as El[Key] extends AnyFunction
    ? Key
    : never]: El[Key] extends AnyFunction
    ? IgnoredEffectorResult | Parameters<El[Key]>
    : never;
};

interface MetaProps {
  returns?: unknown;
}

// BaseEffect
export type BaseEffect<El> = CommonElementOtherSignatures &
  MetaProps & {
    // short circuit if the property is never
    [Key in keyof El as El[Key] extends never | HTMLElement
      ? never
      : Key]?: Key extends keyof FnSignatures<El> // if the property is a function on the element itself
      ? FnSignatures<El>[Key]
      : // all other properties, pull from the element itself
        El[Key];
  };

export type ChildEffect<
  CE,
  BottomOfEffect = never,
  C = GuaranteedFields<CE>
> = {
  [Key in keyof C as C[Key] extends HTMLElement ? Key : never]?:
    | (C[Key] extends HTMLElement
        ? BaseEffect<C[Key]> &
            (BottomOfEffect extends never ? {} : CommonElementListenerSignatures)
        : never)
    | C[Key]
    | null;
};

export type BaseNative = BaseEffect<HTMLElement>;

export type IgnoredEffectorResult = TIGNORED_EFFECTOR_RESULT;

type ValidateEffectorResult<ResultObject, EffectSpec> = EffectSpec;
// {
//   [Key in keyof ResultObject]: Key extends keyof EffectSpec
//     ? EffectSpec[Key]
//     : never;
// };
// ResultObject is the effect the developer is returning from their function
// EffectSpec is the full possible effect the CustomElement expects to receive, based on its config, lifecycle, etc
// ResultObject extends Array<Obj>
//   ? Array<DiffEffects<ResultObject[number], EffectSpec>>
//   :
// ResultObject extends Obj
//   ? DiffEffects<ResultObject, EffectSpec>
//   : never;
// : ResultObject extends IgnoredEffectorResult
// ? IgnoredEffectorResult

export type Effect<
  Props,
  _BaseEffect = BaseNative & BaseEffect<Props>,
  _BottomOfEffect = _BaseEffect & ChildEffect<Props>,
  _EffectWithoutListeners = _BaseEffect &
    ChildEffect<Props, _BottomOfEffect>,
  TopLevelListeners = CommonElementListenerSignatures
> = _EffectWithoutListeners & TopLevelListeners;

type CA = unknown[] | void;

export type Effector<
  El = any,
  R = {},
  CustomArgs extends CA = void
  // either pass CustomArgs or we will infer it
> = AnyFunction extends (element: any, ...args: infer _CustomArgs) => infer X
  ? (
      element: El,
      ...args: CustomArgs extends void ? _CustomArgs : CustomArgs
    ) => IgnoredEffectorResult | ValidateEffectorResult<X, R>
  : never;

export interface EffectorOptions<
  InputValidator = (...args: any) => false | unknown[],
  OutputValidator = (...args: any) => boolean
> {
  delayNextTask?: boolean;
  validateInput?: InputValidator;
  validateOutput?: OutputValidator;
}
