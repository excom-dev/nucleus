# detect-visibility

Know when something is on screen and react in CSS or Quark — reveal on scroll, scroll-spy, "seen" tracking.

<include-content data-demo="simple"></include-content>

## Features

- **Reveal on scroll** Fade / slide content in as it enters the viewport, no listeners
- **Scroll-spy** Highlight the section on screen, in the page or any scroll container
- **Seen once** Stop watching after the first sighting, and remember it
- **Early / partial triggers** React just before it scrolls in, or once half of it shows
- **Reactive** An event on every change, the visible ratio as data for Quark

## Installation

<include-content is-active template-ref="/views/install-section/install-section.html"></include-content>

## Usage

Wrap the content you want to watch.

```html
<detect-visibility observe-once>
  <section>Fades in once seen</section>
</detect-visibility>
```

Then select on `is-visible` from CSS:

```css
detect-visibility[is-visible] > section {
  opacity: 1;
}
```

Or from Quark:

```quark
detect-visibility[is-visible] ~ nav {
  data-is-seen: "";
}
```

The defaults watch the viewport. Options watch another element, measure against a scroll container, or trigger early.

### API Reference

<include-content is-active template-ref="/views/api-reference/api-reference.html"></include-content>
