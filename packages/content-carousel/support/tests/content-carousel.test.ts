import {
  afterEach,
  describe,
  expect,
  fixture,
  it,
  vi,
  wait,
} from "@excom-dev/heft-rig/profiles/default/config/test-utils";
import "../../index";

describe("content-carousel-slide", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("has isActive boolean", () => {
    const slide = fixture<HTMLContentCarouselSlideElement>(
      `<content-carousel-slide></content-carousel-slide>`,
    );
    expect(slide).dom.to.equalTag(
      `<content-carousel-slide></content-carousel-slide>`,
    );
    slide.setAttribute("is-active", "");
    expect(slide).dom.to.equalTag(
      `<content-carousel-slide is-active></content-carousel-slide>`,
    );
  });
});

describe("content-carousel", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("defaults to first slide if no slides are active", async () => {
    const carousel = fixture<HTMLContentCarouselElement>(
      `<content-carousel>
        <content-carousel-slide></content-carousel-slide>
        <content-carousel-slide></content-carousel-slide>
      </content-carousel>`,
    );
    const firstSlide = carousel.querySelector("content-carousel-slide");
    expect(carousel.getActiveSlide()).to.equal(firstSlide);
  });

  it("auto-plays", async () => {
    const carousel = fixture<HTMLContentCarouselElement>(
      `<content-carousel auto-play="0.1">
        <content-carousel-slide></content-carousel-slide>
        <content-carousel-slide></content-carousel-slide>
      </content-carousel>`,
    );
    const firstSlide = carousel.getActiveSlide();
    await wait(101);
    const secondSlide = carousel.getActiveSlide();
    expect(firstSlide?.localName).to.equal("content-carousel-slide");
    expect(secondSlide?.localName).to.equal("content-carousel-slide");
    expect(secondSlide).not.to.equal(firstSlide);
  });

  it("navigates", async () => {
    const carousel = fixture<HTMLContentCarouselElement>(
      `<content-carousel>
        <content-carousel-slide></content-carousel-slide>
        <content-carousel-slide is-active></content-carousel-slide>
        <content-carousel-slide></content-carousel-slide>
      </content-carousel>`,
    );
    const secondSlide = carousel.getActiveSlide()!;
    carousel.dispatchEvent(new CustomEvent("content-carousel-next"));
    expect(secondSlide).dom.to.equalTag(
      `<content-carousel-slide></content-carousel-slide>`,
    );
    expect(carousel.getActiveSlide()).not.to.equal(secondSlide);
    expect(secondSlide.nextElementSibling).dom.to.equalTag(
      `<content-carousel-slide is-active></content-carousel-slide>`,
    );
    carousel.dispatchEvent(new CustomEvent("content-carousel-back"));
    expect(secondSlide).dom.to.equalTag(
      `<content-carousel-slide is-active></content-carousel-slide>`,
    );
  });

  it("stops auto-play on manual navigation", async () => {
    const carousel = fixture<HTMLContentCarouselElement>(
      `<content-carousel auto-play="0.1">
        <content-carousel-slide></content-carousel-slide>
        <content-carousel-slide></content-carousel-slide>
      </content-carousel>`,
    );
    const firstSlide = carousel.querySelectorAll("content-carousel-slide")[0]!;
    const secondSlide = carousel.querySelectorAll("content-carousel-slide")[1]!;
    carousel.dispatchEvent(new CustomEvent("content-carousel-next"));
    await wait(105);
    expect(carousel.getActiveSlide()).to.equal(secondSlide);
    expect(firstSlide).dom.to.equalTag(
      `<content-carousel-slide></content-carousel-slide>`,
    );
    expect(secondSlide).dom.to.equalTag(
      `<content-carousel-slide is-active></content-carousel-slide>`,
    );
    expect(carousel).dom.to.equalTag(
      `<content-carousel auto-play="0.1" auto-play-stopped last-move="forward"></content-carousel>`,
    );
  });
});
