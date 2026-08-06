# event-handler

Stitch behaviors of your app together, primarily through events.

<include-content data-demo="with-as"></include-content>

## Features

- **Fire custom events** Map any input event, such as clicks, or lifecycles to custom output events
- **Native Commands** Invoke the HTML Command API via `command-name`
- **Retarget** Aim events/commands at any selector (`target-ref`)
- **Global / host listening** Listen to events globally or on any element. Helpful for: escape to dismiss, global shortcuts, etc.
- **Keycode filter** Escape to dismiss, Enter to confirm — gate on specific keys
- **Listen filters** Debounce, selector, and pathname gates
- **Custom Event Payloads** `detail-*` attributes and forms convert to `event.detail` JSON

## Installation

<include-content is-active template-ref="/views/install-section.html"></include-content>

## Usage

Listen (default `click`), then either `fire-event` or `command-name`.

```html
<event-handler fire-event="cart-add">
  Add to cart
</event-handler>
```

Or, for example: successful form submit will re-fetch the related data.
```html
<event-handler listen-for="super-form-success" target-ref="#fetch-todos" fire-event="provider-fetch-trigger">
  <super-form>
    <form>
      <!-- form to create a new todo -->
    </form>
  </super-form>
</event-handler>
```

In a Nucleus/Quark application, this will be one of the most heavily used elements. It is the primary method of linking a functional cause and effect.

### API Reference

<include-content is-active template-ref="/views/api-reference.html"></include-content>

### Examples

#### Fire a custom event

Click dispatches `cart-add` event with `{ sku: "sku-1" }` in `event.detail`.

<include-content data-demo="fire-event"></include-content>

#### Open a dialog

`command-name` invokes the HTML Command API — here `show-modal` opens the sibling `<dialog>`.

<include-content data-demo="command-dialog"></include-content>

#### Close on Enter

`keycode-filter` gates keyboard handling — here Enter, focused in the
`input`, closes the action sheet (local / bubbling events only).

<include-content data-demo="enter-close"></include-content>

#### Escape to dismiss (global)

`host-ref="window"` listens for `keydown` on the window — Escape closes
the dialog even when focus is outside it.

<include-content data-demo="escape-close"></include-content>

#### Cancel a link click

`prevent-default` cancels the native action — here the wrapped `<a>` never navigates. Use `stop-propagation` the same way when you need to stop bubbling instead.

<include-content data-demo="prevent-default"></include-content>

#### Retarget

`target-ref` aims the outgoing event at another element — useful when the target sits outside of the bubble path.

<include-content data-demo="retarget"></include-content>

#### Debounced input / form data

Inherited `delay-ms` + `is-debounced` coalesce noisy `input` into one `search-query` event. Demo below is debounced every 200ms.

Also demonstrated is form conversion into JSON: `text` -> `string`, `checkbox` -> `boolean`, etc. Including the data structure: `detail.strict` -> `{detail: {strict}}`.

<include-content data-demo="debounce"></include-content>
