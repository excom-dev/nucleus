# super-img

Images that load gracefully: blur-up placeholders, automatic retries, fallbacks and instant upload previews, all from the `<img>` you already write.

<include-content data-demo="simple"></include-content>

## Features

- **Placeholder / blur-up** A tiny image, skeleton or spinner until the real one is ready (LQIP)
- **No half-painted images** The image appears once fully decoded
- **Retry flaky images** Ask again before giving up on a slow network / CDN
- **Fallback image** Any element in place of a broken link / 404
- **Upload preview** Show the photo picked in a file input before upload (avatars, profile pictures)
- **Load states** Loading / success / error for CSS and Quark
- **Still your `<img>`** `srcset`, `<picture>` and `loading="lazy"` keep working, and the image shows without JavaScript

## Installation

<include-content is-active template-ref="/views/install-section/install-section.html"></include-content>

## Usage

Wrap your image, and add the helpers you want next to it, each marked with `slot`.

```html
<super-img retry-count="2">
  <img src="/photos/1.jpg" alt="A photo" width="480" height="320">
  <img slot="placeholder" src="/photos/1-tiny.jpg" alt="">
  <img slot="fallback" src="/photos/missing.svg" alt="" loading="lazy">
</super-img>
```

| Child | Shown |
| --- | --- |
| `<img>` / `<picture>` | Your image |
| `slot="placeholder"` | Until the image has loaded |
| `slot="fallback"` | When the image fails |
| `<img slot="preview">` | When a file is picked for upload |

Placeholders and fallbacks can be any element. Style a skeleton, and select on the load states:

```css
super-img > [slot="placeholder"] {
  background: #ddd;
  animation: pulse 1s infinite alternate;
}
super-img[is-error] + figcaption {
  text-decoration: line-through;
}
```

### CSS

The element ships the CSS that stacks the helpers over the image and shows each one at the right moment. To restyle a helper, scope the rule to the state it shows in:

```css
super-img[is-error] > [slot="fallback"] {
  display: grid;
  place-items: center;
}
```

### API Reference

<include-content is-active template-ref="/views/api-reference/api-reference.html"></include-content>

### Examples

#### Retry, then fallback

The image fails three times: two retries, 800ms apart, then the fallback shows and Quark reports the attempts from `super-img-error`. Reload asks again, and this time the image arrives.

<include-content data-demo="fallback"></include-content>

#### Upload preview

Point `file-ref` at a file input: the picked photo shows in `<img slot="preview">` over the current one, and the form's Reset clears it. A file that is not an image clears it too.

<include-content data-demo="preview"></include-content>
