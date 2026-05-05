# nav

Top-bar layout. `<nav>` itself becomes a flex container; add
`.nav-brand` (logo / wordmark), a `<ul>` (or `.nav-list`) of items,
`.nav-spacer` to push trailing content right.

<live-demo src="uikit-themes/nav"></live-demo>

## Active item

Mark the current item with `is-active`, `aria-current`, or `.active` —
all three select the same active style. Works with the
`@excom-dev/spa-route` `<spa-a>` element out of the box (it sets
`is-active`).
