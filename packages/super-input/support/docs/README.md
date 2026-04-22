# super-input

`<super-input>` is a thin wrapper around a native `<input>` that adds three
things web platform inputs don't do well on their own:

- **Live text-template formatting** (phone numbers, dates, SSNs, etc.) without
  replacing the input element.
- **Auto-labeling** — it stitches a sibling `<label>` to the `<input>` without
  forcing you to hand-manage `id`/`for`.
- **Custom validity messages** surfaced through native `setCustomValidity()`,
  so the browser's built-in validation UI shows your copy.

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
