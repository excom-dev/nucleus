import { functionalMutator } from "../../nucleus";
import { Nucleus } from "../../nucleus";

const CONFIG = {
  tag: "content-carousel",
  props: {
    autoPlay: "number",
    autoPlayStopped: "boolean",
    lastMove: "string",
    slideAnimation: "string",
    activeSlide: "element",
    autoPlayInterval: {
      type: "number",
      attr: false,
    },
  },
} as const;

export const ContentCarousel = Nucleus<
  {
    autoPlayInterval: number | null;
    activeSlide: HTMLContentCarouselSlideElement | null;
  },
  typeof CONFIG
>(CONFIG)
  .onConstructed((self) => {
    self.intervalCallback = functionalMutator(self, intervalCallback);
  })
  .onConnected((self) => {
    // default to first slide if no slides are active
    // this is a total hack. not recommended. need to create a native solution, like in prop config
    // or a lifecycle handler
    Object.defineProperty(self, "activeSlide", {
      get: () =>
        (self.querySelector("content-carousel-slide[active]") ||
          self.querySelector(
            "content-carousel-slide"
          )) as HTMLContentCarouselSlideElement,
    });
  })
  .onPropChanged(
    "autoPlay",
    (
      { autoPlay, autoPlayInterval, intervalCallback, autoPlayStopped },
      { oldValue }
    ) => {
      if (oldValue && autoPlayInterval) {
        clearInterval(autoPlayInterval);
      }
      return {
        autoPlayInterval:
          autoPlay && !autoPlayStopped
            ? setInterval(intervalCallback, autoPlay * 1000)
            : null,
      };
    }
  )
  .onPropSet("autoPlayStopped", ({ autoPlayInterval }) => {
    clearInterval(autoPlayInterval);
    return {
      autoPlayInterval: null,
    };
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
      const currentSlide = e.currentTarget?.activeSlide;
      const nextSlide = findSlide(
        currentSlide as HTMLContentCarouselSlideElement,
        isBack
      );
      nextSlide?.setAttribute?.("active", "");
      currentSlide?.removeAttribute("active");
      return {
        lastMove: isBack ? "back" : "next",
        // manual navigation of carousel stops auto-play
        ...(isClick && e.currentTarget.autoPlay
          ? { autoPlayStopped: true }
          : {}),
      };
    }
  );

function intervalCallback() {
  return {
    emit: ["content-carousel-next-auto"],
  };
}

function findSlide(
  currentSlide: HTMLContentCarouselSlideElement | null,
  isPrevious: boolean
): HTMLContentCarouselSlideElement | null {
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
  return nextSlide as HTMLContentCarouselSlideElement;
}

