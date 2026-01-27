export type PropCtor =
  | StringConstructor
  | NumberConstructor
  | BooleanConstructor
  | typeof DOMTokenList
  | FunctionConstructor
  | any;

export type InferPropType<C> = C extends StringConstructor
  ? string
  : C extends NumberConstructor
  ? number
  : C extends BooleanConstructor
  ? boolean
  : C extends typeof DOMTokenList
  ? string[]
  : C extends FunctionConstructor
  ? Function
  : never;

export type InferProps<S extends Record<string, PropCtor>> = {
  [K in keyof S]: InferPropType<S[K]>;
};

declare const __elementOf: unique symbol;

export type ElementOf<S extends Record<string, PropCtor>> = NucleusElement &
  InferProps<S> & { readonly [__elementOf]?: S };

export type ElementCtor<S extends Record<string, PropCtor>> =
  new () => ElementOf<S>;

export interface ElementBuilder<S extends Record<string, PropCtor>> {
  Element: ElementCtor<S>;
  Props: S;
  defineMethods: <
    FnObj extends Record<string, Effector<ElementOf<S>, any>>,
    MethodSignatures = {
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
  ) => ElementBuilder<S & MethodSignatures>;
  onConstructed(fn: (el: ElementOf<S>) => any): this;
  onConnected(fn: (el: ElementOf<S>) => any): this;
  onDisconnected(fn: (el: ElementOf<S>) => any): this;
  onAdopted(fn: (el: ElementOf<S>) => any): this;
  onPropChanged(
    name: keyof S,
    fn: (el: ElementOf<S>, previous: any) => any
  ): this;
  onPropSet(name: keyof S, fn: (el: ElementOf<S>) => any): this;
  onPropUnset(name: keyof S, fn: (el: ElementOf<S>) => any): this;
  onEffect(name: keyof S, fn: (el: ElementOf<S>) => any): this;
  onPromiseResolved(name: keyof S, fn: (el: ElementOf<S>) => any): this;
  onPromiseRejected(name: keyof S, fn: (el: ElementOf<S>) => any): this;
  onPromiseCancelled(name: keyof S, fn: (el: ElementOf<S>) => any): this;
  onBroadcast(name: string, fn: (el: ElementOf<S>) => any): this;
  onEvent(name: string, fn: (el: ElementOf<S>) => any): this;
  onEventDefault(name: string, fn: (el: ElementOf<S>) => any): this;
}

export type BuildConfig<S extends Record<string, PropCtor>> = {
  tag: string;
  props: S;
  define?: boolean;
};

export class NucleusElement extends HTMLElement {
    isMoving: boolean;
}


export function _Nucleus<S extends Record<string, PropCtor>>(
  config: BuildConfig<S>
): ElementBuilder<S> {
  type Props = InferProps<S>;

  class El extends NucleusElement {
    #store: Partial<Props> = {};
    isMoving = false;
    constructor() {
      super();

      for (const key of Object.keys(config.props) as (keyof Props)[]) {
        const Ctor = config.props[key] as unknown as PropCtor;

        Object.defineProperty(this, key, {
          enumerable: true,
          configurable: true,
          get: () => this.#store[key] as Props[typeof key],
          set: (raw: unknown) => {
            let coerced: any;
            if (Ctor === String) coerced = String(raw);
            else if (Ctor === Number) coerced = Number(raw);
            else if (Ctor === Boolean) coerced = Boolean(raw);
            else coerced = raw;

            this.#store[key] = coerced;
          },
        });
      }
    }
  }

  const builder = {
    Element: El as unknown as ElementCtor<S>,
  };

  return builder as ElementBuilder<S>;
}


// import { BuildElement } from "@excom-dev/nucleus/test";

// export const UserCard = BuildElement({
//   tag: "user-card",
//   props: {
//     name: String,
//     age: Number,
//   },
// })
// .onConstructed((el) => {
//   console.log("UserCard constructed", el.name, el.age);
// }).onConnected((el) => {
//   console.log("UserCard connected", el.name, el.age);
// });

// const x = new UserCard.Element();

// x.name = 1;

type AnyFunction<Args extends any[] = any[], R = any> = (
  ...args: Args
) => R;
type CA = unknown[] | void;
type Effector<
  El = any,
  // @ts-ignore WIP
  EffectSpec = {},
  CustomArgs extends CA = void
  // either pass CustomArgs or we will infer it
> = AnyFunction extends (
  element: any,
  ...args: infer _CustomArgs
  // @ts-ignore WIP
) => infer Result
  ? (
      element: El,
      ...args: CustomArgs extends void ? _CustomArgs : CustomArgs
    ) => any
  : // todo replace with below
    // ValidateEffectorResult<Result, EffectSpec>
    never;
