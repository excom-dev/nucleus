# grid

Flexbox-first layout primitives. `.row` and `.col` set up a flex
container with a `--flex-gap` custom property; the `.gap-*` utilities
adjust the gap, the `.h-*` and `.v-*` utilities align children, and
`.equal` distributes space evenly.

<live-demo src="uikit-themes/grid"></live-demo>

## Spacing

`.gap-{xs,sm,md,lg,xl}` map to the `--u-space-*` tokens. `.padded` /
`.padded-{sm,md,lg,xl}` apply the same scale to padding.

## Block layout

- `section` / `.section` — centered, max-width 800px, padded
- `.full-width` — same width constraint, no padding
- `.center-self` — `margin-inline: auto`
- `.full-height` (combined with a parent) — flex column to viewport height
- `.container` — `container-type: inline-size`
