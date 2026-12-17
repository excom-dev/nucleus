# provider-storage

Save and restore drafts, preferences and carts in `localStorage` / `sessionStorage` with plain HTML forms.

<include-content data-demo="draft"></include-content>

## Features

- **Remember anything** Drafts, preferences, carts, recently viewed items, kept across reloads
- **Reads on its own** The saved value is ready for Quark as soon as the page loads
- **Forms save** Replace, merge, append to a list or remove, picked like a form `method`
- **Autosave** Save on `change`, `input`, `submit`, or from any button
- **Local / session** Keep it across visits, or for this tab only

## Installation

<include-content is-active template-ref="/views/install-section/install-section.html"></include-content>

## Usage

Name a storage key. The saved value is read right away, ready for Quark.

```html
<provider-storage key-name="user-preferences"></provider-storage>
```

To save a form, put it inside and add `listen-for`: `submit` saves on submit, `change` autosaves.

```html
<provider-storage key-name="checkout-draft" store-name="session" listen-for="change">
  <form>
    <input name="email" type="email">
    <input name="quantity" type="number" value="1">
  </form>
</provider-storage>
```

The form's `method` picks the kind of save: `put` replaces (the default), `patch` merges, `post` appends to a list, `delete` removes.

To show what was saved, wrap the writer in a reader that reads again after each save, and fill the page from it with Quark:

```html
<provider-storage key-name="cart" listen-for="lifecycle:connected provider-storage-changed">
  <provider-storage id="cart" key-name="cart" listen-for="submit">
    <form method="post">
      <input name="sku" value="kettle">
      <button>Add to cart</button>
    </form>
    <button command="--delete" commandfor="cart">Empty cart</button>
  </provider-storage>
</provider-storage>
```

Hook the state with CSS:

```css
provider-storage[is-error]::before { content: "Could not save."; }
```

### API Reference

<include-content is-active template-ref="/views/api-reference/api-reference.html"></include-content>

### Examples

#### Seed & re-read

App code writes the value below; the button then sends `--get` to read it again.

<include-content data-demo="simple"></include-content>
