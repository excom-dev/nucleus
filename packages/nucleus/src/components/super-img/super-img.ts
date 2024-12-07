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
  .onConnected((self) => ({
    mirror: {
      addListeners: [
        [
          "error",
          ({ currentTarget, message }) => {
            return {
              mirror: {
                src:
                  self.fallback && currentTarget?.src !== self.fallback
                    ? self.fallback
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
