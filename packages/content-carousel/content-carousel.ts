import type { ContentCarouselSlide } from "./content-carousel-slide";
import { ConstructorType, Nucleus } from "@excom-dev/nucleus";

type T_HTMLContentCarouselSlideElement =
  typeof ContentCarouselSlide.CustomElement;

/**
 * Rotates a set of slides — swipe-free, event-driven, auto-play optional.
 * Pair with `<event-handler>` for nav buttons; fires a change event other
 * elements can react to.
 *
 * @summary Slide rotator — auto-play, manual nav, slide or fade transition.
 *
 * @descendant content-carousel-slide - Slides to rotate through. The first,
 *   or whichever has `is-active`, is shown initially.
 *
 * @listens content-carousel-back - Shows the previous slide (wraps to last).
 *   Stops auto-play.
 * @listens content-carousel-next - Shows the next slide (wraps to first).
 *   Stops auto-play.
 *
 * @fires content-carousel-slide-changed - After any slide change, manual or
 *   auto. `event.detail` is `{ activeSlide, previousSlide }`.
 *
 * @example
 * <content-carousel auto-play="5">
 *   <content-carousel-slide is-active>One</content-carousel-slide>
 *   <content-carousel-slide>Two</content-carousel-slide>
 * </content-carousel>
 */
export const ContentCarousel = Nucleus({
  tag: "content-carousel",
  props: {
    /**
     * @option
     * Seconds between automatic slide advances. Unset disables auto-play.
     */
    autoPlay: Number,
    /**
     * @option
     * Transition used when the active slide changes.
     * @values slide | fade
     * @default slide
     */
    slideAnimation: String,
    /**
     * @state
     * Direction of the most recent slide change — drives the CSS
     * animation direction.
     * @values forward | back
     */
    lastMove: String,
    /**
     * @option
     * @state
     * Set automatically after manual navigation to pause auto-play. Set
     * it directly to pause / resume auto-play programmatically.
     */
    autoPlayStopped: Boolean,
    // private state
    autoPlayIntervalId: Object as unknown as ConstructorType<
      ReturnType<typeof setInterval>
    >,
  },
})
  .defineMethods({
    intervalCallback: () => ({ emit: ["content-carousel-next-auto"] }),
    getActiveSlide: (element) => ({
      returns: (element.querySelector("content-carousel-slide[is-active]") ||
        element.querySelector(
          "content-carousel-slide"
          // Forced to define type, as inferrence creates bizarre circular type issue
        )) as unknown as T_HTMLContentCarouselSlideElement | null,
    }),
  })
  .onPropChanged(
    "autoPlay",
    (
      { autoPlay, autoPlayIntervalId, intervalCallback, autoPlayStopped },
      previous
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
    }
  )
  .onDisconnected(
    ({ autoPlay }) =>
      autoPlay && {
        autoPlayStopped: true,
      }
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
  isPrevious: boolean
): T_HTMLContentCarouselSlideElement | null {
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
  return nextSlide as T_HTMLContentCarouselSlideElement;
}
