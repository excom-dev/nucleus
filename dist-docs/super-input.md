# `<super-input>`

**Tag:** `<super-input>`

## Installation

`@excom-dev/super-input` v1.0.3

```bash
pnpm add @excom-dev/super-input
```

```bash
npm install @excom-dev/super-input
```

```bash
yarn add @excom-dev/super-input
```

### Import

```ts
import "@excom-dev/super-input";
```

```css
@import "@excom-dev/super-input/super-input.css";
```

## API

### Options

| Name | Type | Description |
| --- | --- | --- |
| `reflect-value` | `boolean` | When set, the current input value is mirrored to the `current-value` attribute so CSS and selectors can respond to it. Off by default because reflecting every keystroke is not free. |
| `text-format` | `string` | Pattern defining visible formatting. Use `x` for any digit and any other character as a literal. Examples: `(xxx) xxx-xxxx`, `xx/xx/xxxx`, `xxx-xx-xxxx`. When set, the input value is live-formatted on every keystroke. |
| `invalid-message` | `string` | If set, this message is installed via `setCustomValidity()` when the native `invalid` event fires, and cleared on the next `keydown`. Makes built-in HTML validation surface a custom message. |
| `auto-label` | `boolean` | When set, generates or uses an existing `id` on the `<input>` and associates the `<label>`. |

### Expected Children

| Relationship | Selector | Required | Description |
| --- | --- | --- | --- |
| `input` | descendant | yes | Required native `<input>` to enhance. |
| `label` | descendant | no | Optional native `<label>`. When `auto-label` is set, its `for` attribute is linked to the input's `id`. |

### State (read-only)

| Name | Type | Description |
| --- | --- | --- |
| `current-value` | `string` | Actively reflects the input's value when `reflect-value` is set. |

### Listens for

| Name | Description |
| --- | --- |
| `super-input-stepup` | Dispatch this event at the element to increment the wrapped numeric `<input>` by its `step` (or `1`). Propagation is stopped so the event does not escape the element. |
| `super-input-stepdown` | Dispatch this event at the element to decrement the wrapped numeric `<input>` by its `step` (or `1`). Propagation is stopped so the event does not escape the element. |

## Guide

# super-input

`<super-input>` is a thin wrapper around a native `<input>` that adds a few features, including:

- **Live text-template formatting** — without
  replacing the input element (e.g. phone numbers, dates, SSNs)
- **Auto-labeling** — it stitches a sibling `<label>` to the `<input>` without
  forcing you to hand-manage `id`/`for`
- **Custom validity messages** — surfaced through native `setCustomValidity()`,
  so the browser's built-in validation UI shows your copy

It does **not** replace the native input. It enhances it. Everything you know
about `<input>` still applies: `type`, `pattern`, `required`, `min`, `max`,
form submission, accessibility.

## When to use

Use `<super-input>` when you want formatted text input (phone, date, card)
without reaching for a heavyweight input component, or when you want custom
validation messages without writing ad-hoc JavaScript.

Reach for something else if you need a fully custom input rendering (e.g. a
date picker UI or tag/chip editor) — those belong to other components.

## Basic usage

Wrap a native `<input>` and (optionally) a `<label>`. Nothing else is required.

<live-demo src="super-input/basic"></live-demo>

## Formatting input as the user types

Set `text-format` to a template using `x` as a digit placeholder. Everything
else in the template is rendered as a literal.

<live-demo src="super-input/with-format"></live-demo>

Common templates:

- Phone (US): `(xxx) xxx-xxxx`
- Date: `xx/xx/xxxx`
- SSN: `xxx-xx-xxxx`

The wrapped `<input>` sees the formatted value. Pair with `pattern` for
validation.

## Custom validity messages

Set `invalid-message` and the browser's native validation UI will surface it
when the input fails `pattern`, `required`, `min`, `max`, etc.

<live-demo src="super-input/invalid-message"></live-demo>

The message is installed via `setCustomValidity()` on the `invalid` event and
cleared on the next `keydown`, so the input stops being marked invalid as
soon as the user tries again.

## Playground

<live-demo src="super-input/playground"></live-demo>

## Recipes

### Reading the value on submit

Use the form normally. The wrapped `<input>` is part of the form:

```html
<form id="signup">
  <super-input text-format="(xxx) xxx-xxxx" auto-label>
    <label>Phone</label>
    <input name="phone" required />
  </super-input>
  <button type="submit">Sign up</button>
</form>
```

```js
document.querySelector("#signup").addEventListener("submit", (e) => {
  e.preventDefault();
  const data = new FormData(e.target);
  console.log(data.get("phone")); // "(890) 234-0170"
});
```

### Reacting to the value from CSS

Set `reflect-value`. The current value is mirrored to `current-value`:

```css
super-input[current-value=""] {
  border-color: var(--danger);
}
```

### Programmatic step up / down

`<super-input>` listens for `super-input-stepup` and `super-input-stepdown`
on itself and mutates the wrapped `<input>` accordingly. This lets external
+/− buttons drive a numeric input without them needing a direct reference to
the element — any bubbling mechanism (including `<event-handler>`) can
dispatch the event:

```js
el.dispatchEvent(new Event("super-input-stepup"));
el.dispatchEvent(new Event("super-input-stepdown"));
```

Propagation is stopped inside the handler so the event does not escape the
element.

## Accessibility

- Always include a `<label>`. `auto-label` wires up the `for`/`id` link, but
  it does not invent label text. The `<label>` text is what screen readers
  announce.
- `invalid-message` flows through `setCustomValidity()`, which assistive
  technologies already understand.
- `text-format` reformats the visible value only; it does not interpose in the
  input's `type` or `pattern`, so keyboards on mobile still follow those.

## Demo sources

### basic

```html
<super-input auto-label class="raised">
  <label>Your name</label>
  <input />
</super-input>
```

### invalid-message

```html
<form>
  <super-input
    text-format="(xxx) xxx-xxxx"
    invalid-message="That doesn't look like a US phone number"
    auto-label
    class="raised"
  >
    <label>Phone number</label>
    <input required pattern="^\(\d{3}\)\s\d{3}-\d{4}" />
  </super-input>
  <button type="submit">Submit</button>
</form>
```

### playground

```html
<form id="demo-form">
  <super-input reflect-value text-format="(xxx) xxx-xxxx" invalid-message="Invalid phone number" auto-label class="raised">
    <label>Phone Number</label>
    <input value="8902340170" pattern="^\(\d{3}\)\s\d{3}-\d{4}" />
  </super-input>
  <button type="submit">Submit</button>
</form>

<h3>Configure <code>&lt;super-input&gt;</code></h3>
<event-handler listen-for="input" mutate-target target-ref="#demo-form super-input" form-ref=":scope form" delay-ms="50" is-debounced>
  <form>
    <label for="reflect-value">reflect-value</label>
    <input name="reflect-value" type="checkbox" id="reflect-value" checked>
    <br>
    <super-input reflect-value auto-label class="raised">
      <label>text-format</label>
      <input name="text-format" type="text" placeholder="e.g. (xxx) xxx-xxxx" value="(xxx) xxx-xxxx">
    </super-input>
    <br>
    <super-input reflect-value auto-label class="raised">
      <label>invalid-message</label>
      <input name="invalid-message" type="text" placeholder="e.g. Invalid phone number" value="Invalid phone number">
    </super-input>
  </form>
</event-handler>

<h3>Configure the wrapped <code>&lt;input&gt;</code></h3>
<event-handler listen-for="input" mutate-target target-ref="#demo-form input" form-ref=":scope form" delay-ms="50" is-debounced>
  <form>
    <super-input reflect-value class="raised">
      <label>pattern</label>
      <input name="pattern" type="text" placeholder="e.g. ^\(\d{3}\)\s\d{3}-\d{4}" value="^\(\d{3}\)\s\d{3}-\d{4}">
    </super-input>
  </form>
</event-handler>

<h3>Live attributes</h3>
<present-element target-ref="#demo-form super-input" class="break-attrs" ignore-attrs="class"></present-element>
<present-element target-ref="#demo-form input" class="break-attrs"></present-element>
```

### with-format

```html
<super-input text-format="(xxx) xxx-xxxx" auto-label class="raised">
  <label>Phone number</label>
  <input value="8902340170" />
</super-input>
```
