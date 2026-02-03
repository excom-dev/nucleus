import { ContentCarousel } from "./content-carousel";
import { ContentCarouselSlide } from "./content-carousel-slide";

ContentCarousel.define();
ContentCarouselSlide.define();

export { ContentCarousel, ContentCarouselSlide };

declare global {
  type TContentCarouselElement = typeof ContentCarousel.CustomElement
  type TContentCarouselSlideElement = typeof ContentCarouselSlide.CustomElement;
  interface HTMLContentCarouselElement extends TContentCarouselElement {}
  interface HTMLContentCarouselSlideElement extends TContentCarouselSlideElement {}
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
