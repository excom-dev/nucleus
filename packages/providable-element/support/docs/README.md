# providable-element

The shared base behind every provider: one way to say when it acts, one way to send a form.

## Features

- **Shared triggers** Act on connect, on `submit`, `input`, or any event
- **Form sending** The provider's `<form>` goes along as typed JSON
- **Native submit handling** No page reload, and a failed validation still stops the submit
- **Nestable** Providers inside providers each act with their own form
- **Command friendly** Any button can trigger a provider

## Installation

<include-content is-active template-ref="/views/install-section/install-section.html"></include-content>

## Usage

Every provider acts on connect by default, and again when its address (URL / key) changes. To send a form, put it inside and add `listen-for="submit"`.

| Provider | By default | With its form |
|---|---|---|
| `provider-fetch` | fetches `api-url` | sends the form to its `action` / `method` |
| `provider-storage` | reads `key-name` | writes the form |
| `provider-sse` | opens `source-url` | reopens with the fields as query params |
| `provider-websocket` | joins `socket-url` | sends the form as JSON |

To write a provider, compose `ProvidableElement`, override `_act` with what it does, and forward commands and address changes to the base.

```ts
import { ProvidableAction, ProvidableElement } from "@excom/providable-element";
import { Neutron } from "@excom/neutron";

export const ProviderEcho = Neutron.compose([
  ProvidableElement,
  Neutron({
    tag: "provider-echo",
    props: {
      echoKey: String,
      isError: Boolean,
      provision: Object,
    },
  }),
])
  .defineMethods({
    _act: (_el, { payload }: ProvidableAction) => ({ provision: payload }),
  })
  // `lifecycle:connected` acts again when the address changes
  .onEffect(["echoKey"], (_el, previous) => ({ _addressChanged: [previous] }))
  .onCommand("--echo", (_el, event) => ({ _runCommand: [event] }));

ProviderEcho.define();
```

```html
<provider-echo listen-for="submit">
  <form>
    <input name="title">
    <button>Echo</button>
  </form>
</provider-echo>
```

### API Reference

<include-content is-active template-ref="/views/api-reference/api-reference.html"></include-content>

There are no demos for this package: see [provider-fetch](/packages/provider-fetch) and [provider-storage](/packages/provider-storage) for the base in action.
