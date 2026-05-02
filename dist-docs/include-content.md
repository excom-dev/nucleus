# `<include-content>`

**Tag:** `<include-content>`

## Installation

`@excom-dev/include-content` v1.0.3

```bash
pnpm add @excom-dev/include-content
```

```bash
npm install @excom-dev/include-content
```

```bash
yarn add @excom-dev/include-content
```

### Import

```ts
import "@excom-dev/include-content";
```

```css
@import "@excom-dev/include-content/include-content.css";
```

## API

### Options

| Name | Type | Description | Inherited from |
| --- | --- | --- | --- |
| `host-ref` | `string` | - unset (default): renders into the element's light DOM (the element itself is the host). - `"shadow"`: attaches an open shadow root on first render and places content there. - `"iframe"`: appends an `<iframe>` child and renders into its `body`, isolating styles, scripts, and the document context from the host page. - any other value: treated as a CSS selector and resolved with `selectOne()` against this element's scope; rendered into the selected element. | `@excom-dev/renderable-element` |

## Demo sources

### demo

```html
<main>
    <style>
        main {
            width: 100%;
            position: relative;
            
            #below {
                padding-bottom: 100vh;
            }

            include-content[is-active]> :not(template) {
                border: 1px solid green;
                display: block;
                padding: 5px;
            }
        }
    </style>
    <h2 id="below">Scroll down to demo include-content...</h2>
    When lazy loading include-content, it's strongly recommended to set a min-height/min-width that somewhat matches the
    height/width of the expected content.
    <br>
    Otherwise, if height/width is near-zero, the list of include-content elements will all immediately load when
    scrolled into view, since they'll all be visible at the same time.
    <br>
    Once the first few load their content, the subsequent include-content elements will be pushed off screen, therefore
    unloading them (if lazy-unload is set).
    <include-content is-active>
        <template>
            <span>Normal Content</span>
        </template>
    </include-content>
    <present-element target-ref="main include-content:first-of-type"></present-element>
    <hr>
    <include-content idle-load>
        <template>
            <span>Idle Content</span>
        </template>
    </include-content>
    <present-element target-ref="main include-content:nth-of-type(2)"></present-element>
    <hr>
    <include-content lazy-load>
        <template>
            <span>Lazy loaded content</span>
        </template>
    </include-content>
    <present-element target-ref="main include-content:nth-of-type(3)"></present-element>
    <hr>
    <include-content lazy-load lazy-unload>
        <template>
            <span>Lazy loaded and</span>
            <span>unloaded content</span>
        </template>
    </include-content>
    <present-element target-ref="main include-content:nth-of-type(4)"></present-element>
    <hr>
    <include-content template-ref="#foo-ref" idle-load lazy-unload></include-content>
    <present-element target-ref="main include-content:nth-of-type(5)"></present-element>
    <hr>
    <template id="foo-ref">
        <span>Selector ref, idle load, lazy unload</span>
    </template>
    <include-content template-ref="/src/components/include-content/demo-url-ref.html" lazy-load pre-fetch="idle"></include-content>
    <present-element target-ref="main include-content:nth-of-type(6)"></present-element>
</main>
```

### demo-url-ref

```html
<span>From url ref, idle pre-fetch, lazy load</span>
```
