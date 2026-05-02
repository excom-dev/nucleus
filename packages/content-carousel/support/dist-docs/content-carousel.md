# `<content-carousel>`

**Tag:** `<content-carousel>`

## Installation

`@excom-dev/content-carousel` v1.0.5

```bash
pnpm add @excom-dev/content-carousel
```

```bash
npm install @excom-dev/content-carousel
```

```bash
yarn add @excom-dev/content-carousel
```

### Import

```ts
import "@excom-dev/content-carousel";
```

```css
@import "@excom-dev/content-carousel/content-carousel.css";
```

## Guide

```html
<content-carousel auto-play="3" slide-animation="fade">
  <event-handler fire-event="content-carousel-back"><</event-handler>
  <event-handler fire-event="content-carousel-next">></event-handler>
  <content-carousel-slide>
    <img alt="slide 1" src="/imgs/0" />
  </content-carousel-slide>
  <content-carousel-slide is-active>
    <img alt="slide 3" src="/imgs/1" />
  </content-carousel-slide>
  <content-carousel-slide>
    <img alt="slide 3" src="/imgs/2" />
  </content-carousel-slide>
</content-carousel>
```

Bugs:

- Slide animation: Switching from forward to back or vise versa causes jumpiness where last slide is breifly shown, due to either z-index or hard change of tranformX from 100% to -100%

## Demo sources

### demo

```html
<main>
  <style>
    content-carousel {
      width: 100%;
      height: 300px;
    }
  </style>
  <content-carousel auto-play="2">
    <content-carousel-slide>
      <h2>Content Carousel Demo</h2>
      <p>This is a simple demo of the content carousel component.</p>
    </content-carousel-slide>
    <content-carousel-slide>
      <h3>Item 2</h3>
    </content-carousel-slide>
    <content-carousel-slide>
      <h3>Item 3</h3>
    </content-carousel-slide>
  </content-carousel>

  <present-element target-ref="main content-carousel"></present-element>
  <present-element target-ref="main content-carousel-slide:first-of-type"></present-element>
  <present-element target-ref="main content-carousel-slide:nth-of-type(2)"></present-element>
  <present-element target-ref="main content-carousel-slide:last-of-type"></present-element>
</main>
```
