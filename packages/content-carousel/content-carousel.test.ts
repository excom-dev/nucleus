// @vitest-environment happy-dom
import { describe, it, expect, afterEach } from "@excom-dev/heft-rig/node_modules/vitest";
import "./index";
import { wait } from "@excom-dev/uikit-utils";

describe("content-carousel-slide", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });
  it("has isActive boolean", () => {
    document.body.innerHTML = `<content-carousel-slide></content-carousel-slide>`;
    const slide = document.querySelector("content-carousel-slide")!;
    expect(slide.isActive).to.be.false;
    slide.setAttribute("is-active", "");
    expect(slide.isActive).to.be.true;
  });
});

describe("content-carousel", () => {
  it("defaults to first slide if no slides are active", async () => {
    document.body.innerHTML = `
      <content-carousel>
        <content-carousel-slide></content-carousel-slide>
        <content-carousel-slide></content-carousel-slide>
      </content-carousel>
    `;
    const carousel = document.querySelector("content-carousel")!;
    const firstSlide = carousel.querySelector("content-carousel-slide");
    expect(carousel.getActiveSlide()).to.equal(firstSlide);
  });

  it("auto-plays", async () => {
    document.body.innerHTML = `
      <content-carousel auto-play="0.1">
        <content-carousel-slide></content-carousel-slide>
        <content-carousel-slide></content-carousel-slide>
      </content-carousel>
    `;
    const carousel = document.querySelector("content-carousel")!;
    const firstSlide = carousel.getActiveSlide();
    await wait(101);
    const secondSlide = carousel.getActiveSlide();
    expect(firstSlide?.localName).to.equal("content-carousel-slide");
    expect(secondSlide?.localName).to.equal("content-carousel-slide");
    expect(secondSlide).not.to.equal(firstSlide);
  });

  it("navigates", async () => {
    document.body.innerHTML = `
      <content-carousel>
        <content-carousel-slide></content-carousel-slide>
        <content-carousel-slide is-active></content-carousel-slide>
        <content-carousel-slide></content-carousel-slide>
      </content-carousel>
    `;
    const carousel = document.querySelector("content-carousel")!;
    const secondSlide = carousel.getActiveSlide()!;
    carousel.dispatchEvent(new CustomEvent("content-carousel-next"));
    expect(secondSlide.isActive).to.be.false;
    expect(carousel.getActiveSlide()).not.to.equal(secondSlide);
    expect(
      (secondSlide.nextElementSibling as HTMLContentCarouselSlideElement)
        .isActive
    ).to.be.true;
    carousel.dispatchEvent(new CustomEvent("content-carousel-back"));
    expect(secondSlide.isActive).to.be.true;
  });

  it("stops auto-play on manual navigation", async () => {
    document.body.innerHTML = `
      <content-carousel auto-play="0.1">
        <content-carousel-slide></content-carousel-slide>
        <content-carousel-slide></content-carousel-slide>
      </content-carousel>
    `;
    const carousel = document.querySelector("content-carousel")!;
    const firstSlide = carousel.querySelector(
      "content-carousel-slide:first-of-type"
    )!;
    const secondSlide = carousel.querySelector(
      "content-carousel-slide:last-of-type"
    )!;
    carousel.dispatchEvent(new CustomEvent("content-carousel-next"));
    await wait(105); // Wait for auto-play to change slide
    expect(carousel.getActiveSlide()).to.equal(secondSlide);
    expect(firstSlide.isActive).to.be.false;
    expect(secondSlide.isActive).to.be.true;
    expect(carousel.autoPlayStopped).to.be.true;
  });
});
