# clipboard-copy

Copy-to-clipboard buttons that say "Copied!" — for code snippets, invite links, API keys.

<include-content data-demo="simple"></include-content>

## Features

- **One-click copy** Copy to clipboard from any button
- **Copy anything** Its own text, a field's value, a code block elsewhere on the page
- **"Copied!" feedback** A lasting check mark in CSS, a momentary "Copied!" in Quark
- **Error aware** Know when the browser refuses, and say so
- **Accessible** A native `<button>` triggers it, keyboard and screen readers included

## Installation

<include-content is-active template-ref="/views/install-section/install-section.html"></include-content>

## Usage

Put the text inside it and point a button at it.

```html
<clipboard-copy id="share">https://example.com/join</clipboard-copy>
<button command="--copy" commandfor="share">Copy link</button>
```

To copy something else on the page, name it with `target-ref`.

```html
<input id="api-key" value="sk-123" readonly />
<clipboard-copy id="copy-key" target-ref="#api-key"></clipboard-copy>
<button command="--copy" commandfor="copy-key">Copy key</button>
```

Then show that it worked. `did-copy` marks a successful copy for CSS:

```css
clipboard-copy[did-copy] + button::after {
  content: " ✓";
}
```

And the `clipboard-copy-success` event drives a momentary "Copied!" from Quark:

```quark
clipboard-copy {
  @on clipboard-copy-success {
    + button {
      content: "Copied!";
      @delay 2000 { content: "Copy"; }
    }
  }
}
```

### API Reference

<include-content is-active template-ref="/views/api-reference/api-reference.html"></include-content>
