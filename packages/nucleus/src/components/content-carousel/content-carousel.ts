import { Nucleus } from "../../nucleus";

const CONFIG = {
  tag: "content-carousel",
  props: {
    autoPlay: "number",
    autoPlayStopped: "boolean",
    lastMove: "string",
    slideAnimation: "string",
    activeSlide: "element",
    intervalCallback: "effector",
    autoPlayInterval: {
      type: "number",
      attr: false,
    },
  },
} as const;

export const ContentCarousel = Nucleus<
  {
    activeSlide: HTMLContentCarouselSlideElement | null;
  },
  typeof CONFIG
>(CONFIG)
  .onConstructed(() => ({
    intervalCallback: () => ({
      emit: ["content-carousel-next-auto"],
    }),
  }))
  .onConnected((element) => {
    // default to first slide if no slides are active
    // this is a total hack. not recommended. need to create a native solution, like in prop config
    // or a lifecycle handler
    Object.defineProperty(element, "activeSlide", {
      get: () =>
        (element.querySelector("content-carousel-slide[is-active]") ||
          element.querySelector(
            "content-carousel-slide"
          )) as HTMLContentCarouselSlideElement,
    });
  })
  .onPropChanged(
    "autoPlay",
    (
      { autoPlay, autoPlayInterval, intervalCallback, autoPlayStopped },
      previous
    ) => {
      if (previous.autoPlay && autoPlayInterval) {
        clearInterval(autoPlayInterval);
      }
      return {
        autoPlayInterval:
          autoPlay && !autoPlayStopped
            ? (setInterval(intervalCallback, autoPlay * 1000) as any as number)
            : null,
      };
    }
  )
  .onDisconnected(
    ({ autoPlay }) =>
      autoPlay && {
        autoPlayStopped: true,
      }
  )
  .onPropSet("autoPlayStopped", ({ autoPlayInterval }) => {
    if (autoPlayInterval || autoPlayInterval === 0) {
      clearInterval(autoPlayInterval as number);
      return {
        autoPlayInterval: null,
      };
    }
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
      nextSlide?.setAttribute?.("is-active", "");
      currentSlide?.removeAttribute("is-active");
      return [
        {
          lastMove: isBack ? "back" : "forward",
          // manual navigation of carousel stops auto-play
          ...(isClick && e.currentTarget.autoPlay
            ? { autoPlayStopped: true }
            : {}),
        },
        {
          emit: [
            "content-carousel-slide-changed",
            { detail: { activeSlide: nextSlide, previousSlide: currentSlide } },
          ],
        },
      ];
    }
  );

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
