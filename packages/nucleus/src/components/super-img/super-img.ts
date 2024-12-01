import { Nucleus, ReturnState, NEvent } from "../../nucleus";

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
  .onConnected(() => ({
    mirror: {
      addListeners: [
        ["error", errorHandler],
        ["load", successHandler],
      ],
    },
  }))
  .onPropChanged("src", () => ({
    success: false,
    error: null,
    isLoading: true,
  }));

type CE = ReturnType<typeof SuperImg.create>;

function successHandler(_: NEvent): ReturnState<CE> {
  return {
    isLoading: false,
    success: true,
  };
}

function errorHandler({
  currentTarget,
  message,
}: NEvent<HTMLImageElement, any, ErrorEvent>): ReturnState<CE> {
  const parentElement = currentTarget.parentElement as CE;
  return {
    mirror: {
      src:
        parentElement.fallback && currentTarget?.src !== parentElement.fallback
          ? parentElement.fallback
          : currentTarget?.src,
    },
    isLoading: false,
    error: message,
  };
}
