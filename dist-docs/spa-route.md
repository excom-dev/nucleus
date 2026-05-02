# `<spa-route>`

**Tag:** `<spa-route>`

## Installation

`@excom-dev/spa-route` v1.0.4

```bash
pnpm add @excom-dev/spa-route
```

```bash
npm install @excom-dev/spa-route
```

```bash
yarn add @excom-dev/spa-route
```

### Import

```ts
import "@excom-dev/spa-route";
```

```css
@import "@excom-dev/spa-route/spa-route.css";
```

## API

### Options

| Name | Type | Description | Inherited from |
| --- | --- | --- | --- |
| `host-ref` | `string` | - unset (default): renders into the element's light DOM (the element itself is the host). - `"shadow"`: attaches an open shadow root on first render and places content there. - `"iframe"`: appends an `<iframe>` child and renders into its `body`, isolating styles, scripts, and the document context from the host page. - any other value: treated as a CSS selector and resolved with `selectOne()` against this element's scope; rendered into the selected element. | `@excom-dev/renderable-element` |
| `route-href` | `string` | URL pattern to match against the current route. Supports named placeholders (e.g. `/users/:id`) and wildcards. Either this or `route-regex` must be set for the element to react to navigation. | `@excom-dev/routable-element` |
| `route-regex` | `string` | Regular expression string to match against the current URL, as an alternative to `route-href` when you need more flexibility. | `@excom-dev/routable-element` |
| `match-nested` | `boolean` | Also match when the current URL is a nested path of `route-href` (e.g. `/users` matches `/users/42`). | `@excom-dev/routable-element` |

## Demo sources

### spa-route

```html
<main>
    <style>
        html {
            background: black;
            color: white;
            font-size: 20px;
        }

        .page-links spa-a,
        .page-links-demos spa-a {
            display: block;

            &[is-active] {
                cursor: default;
                pointer-events: none;
                color: #aaa;
                text-decoration: none;
            }
        }

        spa-route>* {
            padding: 50px;
            background: #111;
            margin-top: 20px;
            border: 1px solid #444;
        }
    </style>
    <quark-sheet default-module="/demo.js">
        .page-links-demos {
        content: iterate(getFileNames());
        spa-a {
        route-href: "/" + item;
        content: item;
        }
        }
        #dynamic-demos {
        content: iterate(getFileEntries());
        spa-route {
        route-href: "/" + item[0];
        > template {
        content: dangerousHtml(item[1]);
        }
        }
        }
    </quark-sheet>
    Pages:
    <div class="page-links">
        <spa-a route-href="/event-test">Event test</spa-a>
        <spa-a route-href="/custom-event-test">Custom Event Test</spa-a>
        <spa-a route-href="/return-values-test">Return values Test</spa-a>
        <spa-a route-href="/route-test/123">Route Test</spa-a>
    </div>
    Demos:
    <div class="page-links-demos">
        <template>
            <spa-a></spa-a>
        </template>
    </div>
    <spa-manager>
        <spa-route route-href="/event-test">
            <template>
                Event test:
                <form id="a" onsubmit="console.log('a'); event.preventDefault()">
                    <form id="b" onsubmit="console.log('b'); event.preventDefault()">
                        <span
                            onclick="event.target.dispatchEvent(new SubmitEvent('submit', {bubbles: true}))">Test</span>
                    </form>
                </form>
            </template>
        </spa-route>
        <spa-route route-href="/custom-event-test">
            <template>
                Custom Event test:
                <custom-el></custom-el>
                <event-handler target-ref="spa-route:has(:scope) custom-el" fire-event="custom-el-event">Emission
                    test</event-handler>

                <script type="application/javascript">
                    window.Nucleus({
                        tag: 'custom-el',
                    }).onEventDefault("custom-el-event", (_, event) => {
                        console.log('Default handler ran', event.defaultPrevented);
                    }).define();
                    document.querySelector('custom-el').addEventListener('custom-el-event', (event) => {
                        event.preventDefault();
                        console.log('Default prevented');
                    });
                </script>
            </template>
        </spa-route>
        <spa-route route-href="/return-values-test">
            <template>
                Effector return value test:
                <custom-el2></custom-el2>
                <script type="application/javascript">
                    (() => {
                        const el2 = document.querySelector('custom-el2')
                        el2.addEventListener('custom-el2-connected', () => {
                            console.log("none", el2.shouldReturnNone());
                            console.log("one", el2.shouldReturnOne());
                            console.log("many", el2.shouldReturnMany());
                        });
                        window.Nucleus({
                            tag: 'custom-el2',
                        }).defineEffectors(({
                            shouldReturnNone: () => ({}),
                            shouldReturnOne: () => ({
                                returns: "foo"
                            }),
                            shouldReturnMany: () => [({
                                returns: "foo"
                            }), ({
                                returns: "baz"
                            })]
                        })).onConnected(() => ({ emit: ["custom-el2-connected"] })).define();
                    })()
                </script>
            </template>
        </spa-route>
        <spa-route route-href="/route-test/:id">
            <template>Should show this route, and one below</template>
        </spa-route>
        <spa-route route-href="/route-test" match-nested>
            <template>Also visible</template>
        </spa-route>
        <div id="dynamic-demos">
            <template>
                <spa-route>
                    <template></template>
                </spa-route>
            </template>
        </div>
    </spa-manager>
</main>
```
