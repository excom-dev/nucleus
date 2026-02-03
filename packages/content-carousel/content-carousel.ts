import { ConstructorType, Nucleus } from "@excom-dev/nucleus";
import type { ContentCarouselSlide } from "./content-carousel-slide";

type T_HTMLContentCarouselSlideElement =
  typeof ContentCarouselSlide.CustomElement;

export const ContentCarousel = Nucleus({
  tag: "content-carousel",
  props: {
    // options
    autoPlay: Number,
    slideAnimation: String,
    // public state
    lastMove: String,
    autoPlayStopped: Boolean,
    // private state
    autoPlayIntervalId: Object as unknown as ConstructorType<
      ReturnType<typeof setInterval>
    >,
  },
})
  .defineMethods({
    intervalCallback: () => ({
      emit: ["content-carousel-next-auto"],
    }),
    getActiveSlide: (element) => ({
      returns:
        element.querySelector("content-carousel-slide[is-active]") ||
        (element.querySelector(
          "content-carousel-slide",
          // Forced to define type, as inferrence creates bizarre circular type issue
        ) as unknown as T_HTMLContentCarouselSlideElement | null),
    }),
  })
  .onPropChanged(
    "autoPlay",
    (
      { autoPlay, autoPlayIntervalId, intervalCallback, autoPlayStopped },
      previous,
    ) => {
      if (previous.autoPlay && autoPlayIntervalId) {
        clearInterval(autoPlayIntervalId);
      }
      return {
        autoPlayIntervalId:
          autoPlay && !autoPlayStopped
            ? setInterval(intervalCallback, autoPlay * 1000)
            : null,
      };
    },
  )
  .onDisconnected(
    ({ autoPlay }) =>
      autoPlay && {
        autoPlayStopped: true,
      },
  )
  .onPropSet("autoPlayStopped", ({ autoPlayIntervalId }) => {
    if (autoPlayIntervalId || autoPlayIntervalId === 0) {
      clearInterval(autoPlayIntervalId);
      return {
        autoPlayIntervalId: null,
      };
    }
  })
  .onEvent("content-carousel-back", handleCarouselMove)
  .onEvent("content-carousel-next", handleCarouselMove)
  .onEvent("content-carousel-next-auto", handleCarouselMove);

function handleCarouselMove({ getActiveSlide, autoPlay }, e) {
  e.stopPropagation();
  const isClick = e.type !== "content-carousel-next-auto";
  const isBack = e.type === "content-carousel-back";
  const activeSlide =
    getActiveSlide() as T_HTMLContentCarouselSlideElement | null;
  const nextSlide = findSlide(activeSlide, isBack);
  nextSlide?.setAttribute?.("is-active", "");
  activeSlide?.removeAttribute("is-active");
  return {
    lastMove: isBack ? "back" : "forward",
    // manual navigation of carousel stops auto-play
    ...(isClick && autoPlay ? { autoPlayStopped: true } : {}),
    emit: [
      "content-carousel-slide-changed",
      { detail: { activeSlide: nextSlide, previousSlide: activeSlide } },
    ] as any,
  };
}

function findSlide(
  currentSlide: T_HTMLContentCarouselSlideElement | null,
  isPrevious: boolean,
): T_HTMLContentCarouselSlideElement | null {
  if (!currentSlide) return null;
  const siblingToSelect = isPrevious
    ? "previousElementSibling"
    : "nextElementSibling";
  const nextSlide =
    currentSlide[siblingToSelect]?.tagName === "CONTENT-CAROUSEL-SLIDE"
      ? currentSlide[siblingToSelect]
      : currentSlide.parentElement?.querySelector(
          `content-carousel-slide:${isPrevious ? "last" : "first"}-of-type`,
        );
  return nextSlide as T_HTMLContentCarouselSlideElement;
}
