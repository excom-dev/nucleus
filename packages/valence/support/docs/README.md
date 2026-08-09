# valence

Classless CSS that still loves your custom elements — Pico's elegance, remixed for the modern web.

Valence.css is a lightly modified fork of the excellent
[Pico CSS](https://picocss.com). Pico styles are tightly bound to native tag
names (`article`, `button`, …), which custom elements cannot reuse. Valence
keeps Pico's look and adds:

- **Aliases** — `@custom-selector` synonyms so `[role="…"]` / `.atom-*` (and custom element tags) share the same semantic styles
- **Opt-outs** — `.unstyled` / `.unstyled-all` (and `.unanimated*`) for document flexibility where framework styles would fight you
- **Drop-in themes** — `basic` (Pico-faithful), `flat`, and `paper`; light/dark is a *scheme* (`[data-scheme]`) so themes stay swappable
- **Molecules** — cards, dropdowns, modals, nav, progress, and native `[popover]` styles on top of Pico's atoms
- **Tokens** — `--pico-*` renamed to `--v-*` for a clear Valence namespace

## Features

- **Semantic atoms** Style `article`, `dialog`, `button`, … — same rules apply to `[role="…"]` / `.atom-*` aliases
- **Custom-element friendly** `class="atom-article"` on any host inherits Valence styles without rewriting selectors
- **Drop-in themes** `basic` (Pico-flavor), `flat`, and `paper` — scheme tokens via `[data-scheme="light|dark"]`
- **Opt-outs** `.unstyled` / `.unstyled-all` (and motion: `.unanimated*`)
- **Molecules** Cards, dropdowns, modals, nav, progress, popovers, tooltips

## Installation

<include-content is-active template-ref="/views/install-section.html"></include-content>

## Usage

Import a theme entry (CSS). Prefer aliases when styling custom elements.

```css
@import "@excom-dev/valence/basic.css";
```

```html
<article>Native card</article>
<event-handler class="atom-article">Aliased card</event-handler>
<button class="outline secondary">Outline</button>
```

### API Reference

<include-content is-active template-ref="/views/api-reference.html"></include-content>
