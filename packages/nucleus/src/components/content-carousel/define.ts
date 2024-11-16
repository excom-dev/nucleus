import { ContentCarousel } from "./content-carousel";
import { ContentCarouselSlide } from "./content-carousel-slide";

ContentCarousel.define();
ContentCarouselSlide.define();

export { ContentCarousel, ContentCarouselSlide };

declare global {
  type HTMLContentCarouselElement = ReturnType<
    (typeof ContentCarousel)["create"]
  >;
  type HTMLContentCarouselSlideElement = ReturnType<
    (typeof ContentCarouselSlide)["create"]
  >;
  interface Window {
    HTMLContentCarouselElement: HTMLContentCarouselElement;
    HTMLContentCarouselSlideElement: HTMLContentCarouselSlideElement;
  }
  interface HTMLElementTagNameMap {
    "content-carousel": HTMLContentCarouselElement;
    "content-carousel-slide": HTMLContentCarouselSlideElement;
  }
}
