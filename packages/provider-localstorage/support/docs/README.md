# provider-localstorage

Read a JSON value out of `localStorage` into `data`, declaratively. No
app JS required to display cached client state.

## Features

- **Declarative read** Point `key-name` at a `localStorage` key and read the
  result
- **Reactive to `key-name`** Changing the attribute re-reads immediately
- **Tiny** One attribute, no writes, no storage listener

## Installation

<include-content is-active template-ref="/views/install-section.html"></include-content>

## Usage

```html
<provider-localstorage key-name="user-preferences"></provider-localstorage>
```

**Read-only, and not live.** It reads once per `key-name` set/change —
it does not write to `localStorage`, and it does not listen for the
browser's `storage` event. That means:

- Changes made in another tab won't appear here automatically.
- Changes made by your own app code (`localStorage.setItem(...)`) also
  won't appear until you re-trigger a read — toggle `key-name` (e.g. to
  `""` and back) after writing.

If you need live cross-tab sync, listen for `storage` yourself and
toggle `key-name`, or reach for a purpose-built reactive store instead.

### API Reference

<include-content is-active template-ref="/views/api-reference.html"></include-content>

### Examples

#### Seed & re-read

Since this element never writes, the demo below seeds a value from a
button (toggling `key-name` afterward to force the re-read) so you can
see it work without opening devtools.

<include-content data-demo="simple"></include-content>
