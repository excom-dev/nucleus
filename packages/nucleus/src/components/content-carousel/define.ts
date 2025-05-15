import { ContentCarousel } from "./content-carousel";
import { ContentCarouselSlide } from "./content-carousel-slide";

ContentCarousel.define();
ContentCarouselSlide.define();

export { ContentCarousel, ContentCarouselSlide };

declare global {
  type HTMLContentCarouselElement = typeof ContentCarousel.Element
  type HTMLContentCarouselSlideElement = typeof ContentCarouselSlide.Element
  interface Window {
    HTMLContentCarouselElement: HTMLContentCarouselElement;
    HTMLContentCarouselSlideElement: HTMLContentCarouselSlideElement;
  }
  interface HTMLElementTagNameMap {
    "content-carousel": HTMLContentCarouselElement;
    "content-carousel-slide": HTMLContentCarouselSlideElement;
  }
}

export type { HTMLContentCarouselElement, HTMLContentCarouselSlideElement };