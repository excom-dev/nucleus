# quark

CSS-like orchestration for your HTML — bind attributes, render lists, and wire events without a component tree.

Prefer `<quark-sheet>` for apps; use the `Quark` class when you need a programmatic host (tests, tooling).

## Features

- **CSS-like sheets** Selectors + nested rules that mutate the live DOM
- **`$variables`** Scoped values that nest and resolve in expressions
- **Content rendering** `content`, `template()`, `iterate()`, `dangerousHtml()`
- **Provider data** `data()` pulls Nucleus provider payloads (`nucleus-provision`)
- **Events** `on-*` / `off-*` plus `preventDefault` / `stopPropagation`
- **Attribute helpers** `dataset`, `ariaset`, `class`, `none` to clear
- **JS modules** Call app helpers from expressions via `default-module`
- **Scoped host** Sheet + targets share a parent; updates follow DOM mutations

## Installation

<include-content is-active template-ref="/views/install-section.html"></include-content>

## Usage

App authors almost always load Quark through `<quark-sheet>`:

```html
<section>
  <quark-sheet>
    details[open] [bind-status] {
      content: "Open";
    }
    details:not([open]) [bind-status] {
      content: "Closed";
    }
  </quark-sheet>
  <details>
    <summary>Panel</summary>
    <span bind-status></span>
  </details>
</section>
```

Programmatic API (tests / custom hosts):

```ts
import { Quark } from "@excom-dev/quark";

const quark = new Quark({
  src: `span { content: "four times two equals " + twice(4); }`,
  modules: { dfault: { twice: (n) => n * 2 } },
});
quark.register({ sheetElement }); // host = sheetElement.parentElement
// …
quark.unregister();
```

### Binding attributes

Any property that is not `$…` / `content` / `class` / `dataset` / `ariaset` /
`on-*` becomes an attribute. `none` removes it.

```quark
dialog[open] input {
  autofocus: "";
}
dialog:not([open]) input {
  autofocus: none;
}
```

### Variables & expressions

```quark
main {
  $label: "Ready";
  $count: twice(21);
  [bind-label] { content: $label; }
  [bind-count] { content: $count; }
}
```

Keep expressions simple — evaluation is temporarily JS-backed and will tighten.

### Content

```quark
article {
  content: template("#article-tmpl"); /* or template("/views/a.html") */
}
details:not([open]) p {
  content: none;
}
header {
  content: dangerousHtml(getHeaderHtml());
}
```

### Iterations

```html
<ul>
  <template>
    <li bind-label></li>
  </template>
</ul>
```

```quark
provider-fetch[is-success] {
  $items: data(&).body;
  ul {
    content: iterate($items);
  }
  [bind-label] {
    content: item.label;
  }
}
```

`item` / `index` are available to matching rules for each row. Objects iterate as
key → `index`, value → `item`.

### Provider data

```quark
provider-fetch[is-success] {
  $todo: data(&).body;
  [bind-title] { content: $todo.title; }
}
```

`data(selector)` walks ancestors with `.closest()`. `&` is the fully expanded
current selector.

### Events

```quark
#save {
  on-click: preventDefault, saveDraft;
}
```

```js
// default-module export
export const saveDraft = (e) => { /* … */ };
```

### Limitations (beta)

- Pseudoclasses, sibling selectors, parent selectors (`:has` in sheets), and at-rules are not supported yet
- Adding / removing `class` / `id` does not re-trigger Quark (prefer attributes)

### Pitfalls

Do not render a template that re-matches the same rule — infinite recursion:

```quark
/* BAD — each new span matches again */
span {
  content: template("#span-template");
}
```

### Examples

#### Toggle attribute from open state

```quark
details[open] {
  data-state: "open";
}
details:not([open]) {
  data-state: "closed";
}
```

#### List from a provider

```html
<provider-fetch api-url="/api/todos">
  <ul>
    <template>
      <li bind-title></li>
    </template>
  </ul>
</provider-fetch>
<quark-sheet>
  provider-fetch[is-success] {
    $todos: data(&).body;
    ul { content: iterate($todos); }
    [bind-title] { content: item.title; }
  }
</quark-sheet>
```

#### Call a module helper

```html
<quark-sheet default-module="/helpers.js">
  #out { content: formatPrice($amount); }
</quark-sheet>
```
