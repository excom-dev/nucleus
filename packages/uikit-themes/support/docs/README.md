# @excom-dev/uikit-themes

A semantic-pattern CSS framework: native elements ship with sensible
defaults you can opt out of with `class="unstyled"`, and the same styles
are also available as opt-in component classes.

## Themes

Three themes ship with the package, differentiated **only via CSS custom
properties** — no mixin overrides:

- **`flat`** — Apple/iOS feel (system-ui apple stack, soft radii, subtle
  shadows). Default theme exported via `index.css`.
- **`paper`** — Material Design (Roboto, square radii, layered Material
  shadows).
- **`basic`** — neutral, native feeling on every platform.

Import the one you want:

```css
@import "@excom-dev/uikit-themes/flat.css";
/* or */
@import "@excom-dev/uikit-themes/paper.css";
/* or */
@import "@excom-dev/uikit-themes/basic.css";
```

Or rely on the default:

```css
@import "@excom-dev/uikit-themes/index.css";
```

## Token namespace

Every public design token uses the `--u-*` prefix. Theming a downstream
package is a matter of reassigning these on `:root`. See
`src/global/global-mixins.<theme>.css` for the full list — abbreviated:

- Surfaces: `--u-background-{0,1,2}`, `--u-stroke-{0,1}`, `--u-overlay-0`,
  `--u-multiply-color-{0,1}`
- Foreground: `--u-color-{0,1,2}`, `--u-disabled-0`
- Brand & semantic: `--u-cta-{0,1}`,
  `--u-{red,green,blue,yellow,orange,purple,pink,brown}-0`
- Typography: `--u-font-family-{base,heading,monospace}`,
  `--u-font-size-{xs,sm,md,lg,xl,2xl,3xl}`,
  `--u-font-weight-{normal,medium,bold,heavy}`,
  `--u-line-height-{tight,base,loose}`
- Spacing: `--u-space-{xs,sm,md,lg,xl,2xl,3xl}`
- Radii: `--u-radius-{sm,md,lg,pill}`
- Borders: `--u-border-width-{0,1}`
- Shadows: `--u-shadow-{0,1,2,elevated}`
- Motion: `--u-ease-{out,in,in-out}`,
  `--u-timing-{fast,standard,slow}`
- Z-index: `--u-z-{base,elevated,overlay,modal,toast}`
- Interaction: `--u-scale-active-{0,1}`,
  `--u-filter-brightness-{0,1}`

## Components

Each component below ships with a default element style (opt-out via
`.unstyled`) and an opt-in class equivalent.

| Component | Default selector | Opt-in class | Variants |
|---|---|---|---|
| [`text`](text.md) | `h1`–`h6`, `p` | `.h1`–`.h6`, `.paragraph` | `.text-{xs,sm,md,lg,xl,2xl,3xl}`, `.font-{normal,medium,bold,heavy}`, `.muted`, `.muted-thin`, `.monospace`, `.center-text`, `.truncate`, `.{red,green,blue,…}` |
| [`a`](a.md) | `a` | `.a` | — |
| [`button`](button.md) | `button` | `.button` | `.primary`, `.secondary`, `.stroke`, `.ghost`, `.danger`, `.small`, `.large`, `.block`, `.button-group` |
| [`code`](code.md) | `code` | `.code` | `.token` |
| [`pre`](pre.md) | `pre` | `.pre` | — |
| [`card`](card.md) | — | `.card` | `.elevated`, `.nested`, `.interactive`, `.card-header`, `.card-footer` |
| [`details`](details.md) | `details` | `.details` | `.animated` |
| [`form`](form.md) | `input`, `select`, `textarea`, `label`, `fieldset` | `.input`, `.select`, `.textarea`, `.label`, `.fieldset`, `.checkbox`, `.radio`, `.switch`, `.form-group`, `.form-row`, `.help-text`, `.error-text`, `.tag-label`, `.multi-toggle` | — |
| [`grid`](grid.md) | `section` | `.section` | `.row`, `.col`, `.gap-{xs,sm,md,lg,xl}`, `.h-{justify,center,end}`, `.v-{center,start,end}`, `.equal`, `.two-cols`, `.padded`, `.full-width`, `.full-height`, `.grow`, `.container` |
| [`table`](table.md) | `table` | `.table` | `.striped`, `.hover`, `.bordered`, `.compact` |
| [`dialog`](dialog.md) | `dialog` | `.dialog` | `.dialog-{header,title,body,footer}` |
| [`list`](list.md) | `ul`, `ol`, `dl` | `.ul`, `.ol`, `.dl`, `.dt`, `.dd`, `.li` | `.list-unstyled` |
| [`blockquote`](blockquote.md) | `blockquote` | `.blockquote` | — |
| [`hr`](hr.md) | `hr` | `.hr` | `.thick`, `.strong` |
| [`kbd`](kbd.md) | `kbd` | `.kbd` | — |
| [`badge`](badge.md) | — | `.badge` | `.primary`, `.success`, `.warning`, `.danger`, `.stroke`, `.dot` |
| [`alert`](alert.md) | — | `.alert` | `.info`, `.success`, `.warning`, `.danger`, `.alert-title` |
| [`progress`](progress.md) | `progress` | `.progress` | indeterminate when `value` omitted |
| [`nav`](nav.md) | `nav` | `.nav` | `.nav-brand`, `.nav-spacer`, `.nav-item`, `.nav-list` |
| [`avatar`](avatar.md) | — | `.avatar` | `.sm`, `.md`, `.lg`, `.xl`, `.rounded` |
| [`img`](img.md) | `img`, `figure` | `.img`, `.figure`, `.figcaption` | `.rounded`, `.circle`, `.cover`, `.contain` |

## Opting out

Add `class="unstyled"` to any element to suppress the framework's default
styling. Useful when you need a clickable container, a bare list, or your
own widget chrome.

```html
<a href="#" class="unstyled">…</a>
<ul class="unstyled list-unstyled">…</ul>
```

## Authoring custom components

When a downstream component package wants to consume mixins directly,
import them explicitly (each package builds in isolation):

```css
@import "@excom-dev/uikit-themes/src/mixins.global.css";

my-widget {
  @mixin util-nested-card;
  border-radius: var(--u-radius-md, 8px); /* hardcoded fallback required */
}
```
