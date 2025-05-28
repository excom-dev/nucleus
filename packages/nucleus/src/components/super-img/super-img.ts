import { Nucleus } from "../../nucleus";
const CONFIG = {
  tag: "super-img",
  props: {
    imgSrc: "string",
    success: "boolean",
    error: "string",
    isLoading: "boolean",
    fallback: "string",
    imgElement: "element",
  },
} as const;

export const SuperImg = Nucleus<{ imgElement: HTMLImageElement }, typeof CONFIG>(
  CONFIG
);
SuperImg.onConnected((element) => [
  { imgElement: element.querySelector("img") },
  {
    imgElement: {
      addListeners: [
        [
          "error",
          ({ currentTarget, message }) => {
            return {
              imgElement: {
                src:
                  element.fallback && currentTarget?.src !== element.fallback
                    ? element.fallback
                    : currentTarget?.src,
              },
              isLoading: false,
              error: message,
            };
          },
        ],
        [
          "load",
          () => ({
            isLoading: false,
            success: true,
          }),
        ],
      ],
    },
  },
]).onPropChanged("imgSrc", ({ imgSrc }) => ({
  success: false,
  error: null,
  isLoading: true,
  imgElement: { src: imgSrc || undefined },
}));

// TYPE TESTING

// // type Y = HTMLImageElement extends HTMLElement ? "test" : never;
// // type ESig = ["my-event", () => void];
// // type B = (string | (() => void))[]
// // const foo: B = ["my-event", () => {}];
// // const bar = foo satisfies ESig;
// type Y = Array<any> extends Record<symbol, any> ? "yes" : never;
// const res: Effector<[typeof SuperImg.Element], typeof SuperImg.ReturnState> = (
//   element
// ) => [
//   {
//     appendChild: ["x"],
//     xuyz: "foo",
//   },
// ];
// type TEST = ReturnType<typeof res>;
// const bar = [
//   {
//     appendChild: ["x"],
//     xuyz: "foo",
//   },
// ]

// type Obj = Record<symbol, any>;
// type baz = typeof bar extends Array<Obj> ? "yes" : "no";

// const b = SuperImg.onConnected((element) => [
//   {
//     imgElement: element.querySelector("img"),
//     appendChild: ["x"],
//     xuyz: "foo",
//   },
// ]);

// SuperImg.onConnected((element) => ({
//   imgElement: {
//     src: element.imgSrc,
//     hidden: true,
//   },
//   appendChild: ["x"],
//   xuyz: "foo",
// }))
//   .onPropSet("imgSrc", ({ imgSrc }) => ({
//     success: false,
//     error: null,
//     isLoading: true,
//     imgElement: { src: imgSrc },
//     x: 1,
//   }))
//   .onPropChanged("imgSrc", ({ imgSrc }) => ({
//     success: false,
//     error: null,
//     isLoading: true,
//     imgElement: { src: imgSrc },
//   }))
//   .onPropSet(["imgSrc", "isLoading"], ({ imgSrc }) => ({
//     success: false,
//     error: null,
//     isLoading: true,
//     imgElement: { src: imgSrc },
//     addEventListener: "foo",
//     removeEventListener: ["bar", () => {}],
//     appendChild: ["x"],
//   }))
//   .onPropSet(["imgSrc", "isLoading"], ({ imgSrc, fallback }) => ({
//     success: false,
//     error: null,
//     isLoading: true,
//     imgElement: { src: fallback },
//     addEventListener: "foo",
//     removeEventListener: ["bar", () => {}],
//     appendChild: ["x"],
//   }))
//   .onPropUnset("imgSrc", ({ imgSrc, fallback }) => ({
//     success: false,
//     error: null,
//     isLoading: true,
//     imgElement: {
//       src: "h",
//       inert: true,
//       hidden: "",
//       fakeProp: fallback,
//       removeEventListener: ["bar", () => {}],
//       toggleListeners: [["foo", () => {}, false]],
//     },
//     addEventListener: "foo",
//     removeEventListener: ["bar", () => {}],
//     appendChild: ["x"],
//   }));
