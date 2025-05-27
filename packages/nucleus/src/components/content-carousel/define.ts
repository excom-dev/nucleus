import { ContentCarousel } from "./content-carousel";
import { ContentCarouselSlide } from "./content-carousel-slide";

ContentCarousel.define();
ContentCarouselSlide.define();

export { ContentCarousel, ContentCarouselSlide };

declare global {
  type TContentCarouselElement = typeof ContentCarousel.Element
  type TContentCarouselSlide = typeof ContentCarouselSlide.Element;
  interface HTMLContentCarouselElement extends TContentCarouselElement {}
  interface HTMLContentCarouselSlideElement extends TContentCarouselSlide {}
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
