# provider-fetch

Fetch data with HTML. Pair it with Quark to render the data. Zero app JS.

<include-content data-demo="simple"></include-content>

## Features

- **Provides data** Use Quark to render that data
- **Auto-fetch** Loads as soon as it is on the page, and again when its URL changes
- **Form submit** Send a `<form>` as JSON, no page reload
- **Live search / autosave** Fetch on `input`, `change`, or any event
- **Re-fetch on demand** Any button can refresh the data
- **Loading / error states** Spinners and error messages in plain CSS
- **Highly configurable** Headers, method, credentials, redirect, etc

## Installation

<include-content is-active template-ref="/views/install-section/install-section.html"></include-content>

## Usage

Give it a URL. It fetches right away, and again whenever the URL changes.

```html
<provider-fetch api-url="/api/todos"></provider-fetch>
```

Style its loading and error states with CSS:

```css
provider-fetch[is-loading] { /* show loading spinner */ }
provider-fetch[is-error]::before { content: "An error occurred." }
```

Render the response with Quark:

```quark
provider-fetch[is-success] {
  $todo: prop("provision").body;
  span { content: $todo.title; }
}
```

To send a form, put it inside and add `listen-for="submit"`. The form goes to its own `action` with its own `method`, as JSON.

```html
<provider-fetch listen-for="submit">
  <form action="/api/todos" method="post">
    <input name="title" required>
    <button>Add</button>
  </form>
</provider-fetch>
```

For file uploads, add `enctype="multipart/form-data"`: the form goes as `FormData`, files included.

```html
<provider-fetch listen-for="submit">
  <form action="/api/photos" method="post" enctype="multipart/form-data">
    <input type="file" name="photo">
    <button>Upload</button>
  </form>
</provider-fetch>
```

`listen-for` takes any event: `input` for a live search, `change` for autosave. An invalid form is never sent; add `novalidate` to send it anyway. A button can fetch too:

```html
<button command="--fetch" commandfor="todos">Refresh</button>
<provider-fetch id="todos" api-url="/api/todos"></provider-fetch>
```

When the form sits somewhere else on the page, point at it with `form-ref="#my-form"`.

### API Reference

<include-content is-active template-ref="/views/api-reference/api-reference.html"></include-content>

### Examples

#### Submit a form

The form is posted as JSON to its `action`; the answer is rendered with Quark.

<include-content data-demo="form"></include-content>

#### Comprehensive

This example shows loading state, error state, rendering, and refetching.

<include-content data-demo="refetch"></include-content>
