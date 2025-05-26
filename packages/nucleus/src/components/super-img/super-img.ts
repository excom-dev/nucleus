import { Nucleus } from "../../nucleus";

export const SuperImg = Nucleus({
  tag: "super-img",
  props: {
    imgSrc: "string",
    success: "boolean",
    error: "string",
    isLoading: "boolean",
    fallback: "string",
    imgElement: "element",
  },
})
  .onConnected((element) => [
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
  ])
  .onPropChanged("imgSrc", ({ imgSrc }) => ({
    success: false,
    error: null,
    isLoading: true,
    imgElement: { src: imgSrc },
  }));
