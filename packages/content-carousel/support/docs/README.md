# content-carousel

Rotate slides on autopilot or on click — galleries, hero banners, walkthroughs.

<include-content data-demo="simple"></include-content>

## Features

- **Auto-play** Rotate on a timer via `auto-play`
- **Manual nav** Drive it with `<event-handler>` and a couple of classes
- **Slide or fade** Choose the transition with `slide-animation`
- **Pauses itself** Manual navigation stops auto-play automatically

## Installation

<include-content is-active template-ref="/views/install-section.html"></include-content>

## Usage

Wrap `<content-carousel-slide>` elements in a `<content-carousel>`. Mark one
`is-active`, or leave it unset to default to the first.

```html
<content-carousel auto-play="5">
  <content-carousel-slide is-active>One</content-carousel-slide>
  <content-carousel-slide>Two</content-carousel-slide>
  <content-carousel-slide>Three</content-carousel-slide>
</content-carousel>
```

### API Reference

<include-content is-active template-ref="/views/api-reference.html"></include-content>

### Examples

#### Manual navigation

Fire `content-carousel-back` / `content-carousel-next` from a nested
`<event-handler>` — the `.content-carousel-button-back` /
`.content-carousel-button-next` classes position them for you.

<include-content data-demo="manual"></include-content>

#### Fade transition

`slide-animation="fade"` crossfades instead of sliding.

<include-content data-demo="fade"></include-content>
