# button

`button` and `.button` share the same surface. The default variant is
`primary`. Pile on modifier classes for color, size, and width.

<live-demo src="uikit-themes/button"></live-demo>

## Variants

| Class | Result |
|---|---|
| (none) / `.primary` | Solid CTA color, inverse text |
| `.secondary` | Subdued background, foreground text |
| `.stroke` | Background-0 fill, neutral border |
| `.ghost` | Transparent, CTA text |
| `.danger` | `--u-red-0` fill |
| `.small`, `.large` | Padding & font-size |
| `.block` | `display: flex; width: 100%` |
| `.button-group` (parent) | Joins adjacent buttons into a segmented control |

## States

`:active` triggers `--u-scale-active-0` + `--u-filter-brightness-0`,
`@media (hover: hover)` adds the same on `:hover` / `:focus-visible`,
`:focus-visible` shows `util-focus-ring`, and `:disabled` greys it out.
