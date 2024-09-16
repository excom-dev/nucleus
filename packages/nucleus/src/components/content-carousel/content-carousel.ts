import { functionalMutator } from "../../nucleus";
import { Nuke } from "../../nucleus";
import type { ContentCarouselSlide } from "./content-carousel-slide";

type TContentCarouselSlide = ReturnType<
  (typeof ContentCarouselSlide)["create"]
>;

const CONFIG = {
  tag: "content-carousel",
  props: {
    autoPlay: "number",
    lastMove: "string",
    slideAnimation: "string",
    activeSlide: "element",
    autoPlayInterval: {
      type: "number",
      attr: false,
    },
  },
} as const;

export const ContentCarousel = Nuke<
  { autoPlayInterval: number | null },
  typeof CONFIG
>(CONFIG)
  .onConstructed((self) => {
    self.intervalCallback = functionalMutator(intervalCallback).bind(self);
  })
  .onConnected((self) => {
    // default to first slide if no slides are active
    return {
      activeSlide: (self.querySelector("content-carousel-slide[active]") ||
        self.querySelector("content-carousel-slide")) as TContentCarouselSlide,
    };
  })
  .onPropChanged("autoPlay", ({ autoPlay, autoPlayInterval, intervalCallback }, { oldValue }) => {
    if (oldValue && autoPlayInterval) {
      clearInterval(autoPlayInterval);
    }
    return {
      autoPlayInterval: autoPlay
        ? setInterval(intervalCallback, autoPlay * 1000)
        : null,
    };
  })
  .onPropSet("activeSlide", ({ activeSlide }, { oldValue }) => {
    // must set using attribute since JS setter doesn't exist yet (slide is not yet connected)
    activeSlide?.setAttribute?.("active", "");
    oldValue?.removeAttribute("active");
  })
  .onEvent(
    [
      "content-carousel-back",
      "content-carousel-next",
      "content-carousel-next-auto",
    ],
    (e) => {
      e.stopPropagation();
      const isClick = e.type !== "content-carousel-next-auto";
      const isBack = e.type === "content-carousel-back";
      const nextSlide = findSlide(
        e.currentTarget?.activeSlide as TContentCarouselSlide,
        isBack
      );
      return {
        lastMove: isBack ? "back" : "next",
        activeSlide: nextSlide,
        // manual navigation of carousel stops auto-play
        ...(isClick && e.currentTarget.autoPlay ? { autoPlay: null } : {}),
      };
    }
  );

function intervalCallback() {
  return {
    emit: ["content-carousel-next-auto"],
  };
}

function findSlide(
  currentSlide: TContentCarouselSlide | null,
  isPrevious: boolean
): TContentCarouselSlide | null {
  if (!currentSlide) return null;
  const siblingToSelect = isPrevious
    ? "previousElementSibling"
    : "nextElementSibling";
  const nextSlide =
    currentSlide[siblingToSelect]?.tagName === "CONTENT-CAROUSEL-SLIDE"
      ? currentSlide[siblingToSelect]
      : currentSlide.parentElement?.querySelector(
          `content-carousel-slide:${isPrevious ? "last" : "first"}-of-type`
        );
  return nextSlide as TContentCarouselSlide;
}
