# super-form

Know what changed, what's invalid and whether a submit was tried, on any HTML form.

<include-content data-demo="simple"></include-content>

## Features

- **Dirty tracking** Disable Save until something changed, warn about unsaved changes
- **Validation state** Render inline errors with Quark, field by field
- **Submit attempts** Show errors only after the first try
- **Your own error messages** Swap the browser's bubbles for yours; an invalid form still isn't sent
- **Progressively enhanced** Wraps a native `form`; native validation, submit and reset keep working
- **Outside buttons** Submit, reset or validate from any button, inside the form or not
- **Any transport** Pair it with `provider-fetch`, `provider-storage` or `provider-websocket` to send the form (providers already refuse an invalid one)

## Installation

<include-content is-active template-ref="/views/install-section/install-section.html"></include-content>

## Usage

Wrap a regular form.

```html
<super-form>
  <form>
    <input name="email" type="email" value="ada@example.com" required>
    <button>Save</button>
  </form>
</super-form>
```

Hook the state with CSS:

```css
super-form:not([is-dirty]) button { opacity: 0.5; }
super-form[was-submitted] :invalid { outline: 1px solid red; }
```

Or Quark:

```quark
super-form[was-submitted] {
  $errors: prop("provision").errors;
  [bind-error] { content: $errors[attr("bind-error")]; }
}
super-form:not([was-submitted]) [bind-error] { content: ""; }
```

To send the form, add a provider around it and point `form-ref` at the form:

```html
<provider-fetch listen-for="submit" form-ref="#profile">
  <super-form>
    <form id="profile" action="/api/profile" method="put">
      <input name="email" type="email" value="ada@example.com" required>
      <button>Save</button>
    </form>
  </super-form>
</provider-fetch>
```

### API Reference

<include-content is-active template-ref="/views/api-reference/api-reference.html"></include-content>

### Examples

#### Inline errors and outside buttons

Errors show under each field after the first submit attempt. The buttons sit outside the form: check validity, reset, sign up.

<include-content data-demo="external-trigger"></include-content>
