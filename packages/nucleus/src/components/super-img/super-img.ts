import { Nucleus } from "../../nucleus";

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
    // random: 123,
    mirror: {
      // src: 123,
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

// type X = typeof SuperImg.NucleusElement


function successHandler(_: any): any {
  return {
    isLoading: false,
    success: true,
  };
}

function errorHandler({
  currentTarget,
  message,
}: any): any {
  const parentElement = currentTarget.parentElement as any;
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
