import {
  Nucleus,
} from "../../nucleus";

export const SuperImg = Nucleus({
  tag: "super-img",
  props: {
    src: "string",
    alt: "string",
    success: "boolean",
    error: "string",
    loading: "string",
    isLoading: "boolean",
    fallback: "string",
  },
  mirror: {
    tag: "img",
    props: ["src", "alt", "loading"],
  },
})
  .onConnected((element) => ({
    mirror: {
      addListeners: [
        [
          "error",
          ({ currentTarget, message }) => {
            return {
              mirror: {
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
  }))
  .onPropChanged("src", () => ({
    success: false,
    error: null,
    isLoading: true,
  }));
