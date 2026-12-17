# provider-sse

Live data pushed from your server, straight into HTML: price tickers, notifications, progress bars and streamed AI answers, with no app JS.

<include-content data-demo="simple"></include-content>

The demo streams come from the docs site's service worker: each one ends after a few events so you can watch the browser reconnect on its own.

## Features

- **Server-Sent Events** Point it at an event stream; every message is ready for Quark
- **Auto-reconnect** The browser retries a dropped stream; `--connect` reopens one it gave up on
- **JSON ready** Messages are parsed as JSON, so Quark gets objects, not strings
- **Filtered feeds** A form picks what the stream carries: a symbol, a room, a search
- **Named events** Receive only the event types you ask for
- **Pause / resume** From any `<button>`
- **Leak free** Closes when removed from the page, survives being moved

## Installation

<include-content is-active template-ref="/views/install-section/install-section.html"></include-content>

## Usage

Give it a stream URL. It connects right away; render the latest message with Quark.

```html
<provider-sse source-url="/api/prices">
  <output bind-price></output>
</provider-sse>
```

```quark
provider-sse {
  $quote: prop("provision").data;
  [bind-price] { content: "#{$quote.symbol}: #{$quote.price}"; }
}
```

Show the connection state with CSS:

```css
provider-sse[is-connecting]::before { content: "Connecting…"; }
provider-sse[is-connecting][is-error]::before { content: "Connection lost, retrying…"; }
provider-sse[is-error]:not([is-connecting])::before { content: "Disconnected"; }
```

The browser gives up on some failures, such as an HTTP error or a stopped service worker. Reopen the stream with `--connect`, which does nothing while the browser is still retrying:

```quark
provider-sse {
  @on provider-sse-error {
    @delay 1000 { @command --connect; }
  }
}
```

To connect later, leave `source-url` unset until the stream is wanted:

```quark
main[data-signed-in] provider-sse {
  source-url: "/api/prices";
}
main:not([data-signed-in]) provider-sse {
  source-url: none;
}
```

To filter a stream, put a form inside and add `listen-for`. The stream reopens with the form's fields as query params (`/api/prices?symbol=GLOBEX`); `source-url` carries the first choice.

```html
<provider-sse source-url="/api/prices?symbol=ACME" listen-for="change lifecycle:connected">
  <form>
    <select name="symbol"><option>ACME</option><option>GLOBEX</option></select>
  </form>
</provider-sse>
```

With `listen-for="submit"`, the stream waits for the form: one answer per question.

```html
<provider-sse source-url="/api/answer" listen-for="submit">
  <form>
    <input name="prompt">
    <button>Ask</button>
  </form>
  <output bind-answer></output>
</provider-sse>
```

Pause and resume from any button:

```html
<button command="--close" commandfor="feed">Pause</button>
<button command="--connect" commandfor="feed">Resume</button>
<provider-sse id="feed" source-url="/api/feed"></provider-sse>
```

### API Reference

<include-content is-active template-ref="/views/api-reference/api-reference.html"></include-content>

### Examples

#### Named events

`event-names` receives the server's named `event:` types; the demo shows the name and payload of the last one.

<include-content data-demo="named-events"></include-content>

#### Filtered stream

The stream starts on the first symbol; the select reopens it for another.

<include-content data-demo="filter"></include-content>
