# form

Native form controls (`input`, `select`, `textarea`, `label`,
`fieldset`, `legend`, checkboxes, radios) styled by default. A `.switch`
modifier turns a checkbox into an iOS-style toggle. Layout helpers
(`.form-group`, `.form-row`, `.help-text`, `.error-text`) line everything
up.

<live-demo src="uikit-themes/form"></live-demo>

## States

- `:hover` — border tightens to `--u-stroke-1`
- `:focus`, `:focus-visible` — CTA-color border + 3px halo
- `:disabled` — muted background, not-allowed cursor
- `[aria-invalid="true"]`, `.invalid`, `:invalid:not(:placeholder-shown)`
  — red border + red focus halo

## Tag widgets

Two opt-in widgets ship in this folder for compactness:

- `.tag-label` — pill-style toggle label
- `.multi-toggle.n-2` / `.n-3` — segmented radio with sliding indicator
