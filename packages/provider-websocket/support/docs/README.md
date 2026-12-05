# provider-websocket

Realtime, two-way HTML: chat, live collaboration, multiplayer and tickers over a WebSocket, with no app JS.

## Features

- **WebSocket in HTML** Point it at a `wss://` endpoint; every message is ready for Quark
- **Forms send** A submitted `<form>` goes out as JSON
- **One connection, many elements** A chat form here, a live feed there, on a single socket
- **Auto-reconnect** A dropped connection comes back after the delay you set
- **Connection state** Connecting / open / error for CSS and Quark
- **JSON ready** Messages are parsed as JSON, so Quark gets objects, not strings
- **Subprotocols** `graphql-ws`, MQTT and friends

## Installation

<include-content is-active template-ref="/views/install-section/install-section.html"></include-content>

## Usage

Give it a socket URL. It connects right away; render the latest message with Quark. To send messages, put a form inside and add `listen-for="submit"`.

```html
<provider-websocket id="chat" socket-url="wss://chat.example.com" listen-for="submit" reconnect-delay-ms="2000">
  <p bind-last></p>
  <form>
    <input name="text" required>
    <button>Send</button>
  </form>
</provider-websocket>
```

```quark
provider-websocket {
  $message: prop("provision").data;
  [bind-last] { content: "#{$message.author}: #{$message.text}"; }
}
```

The form goes out as JSON (`{"text":"hi"}`).

Put the form and the feed where they belong: elements on the same `socket-url` share one connection.

```html
<provider-websocket socket-url="wss://chat.example.com">
  <ol bind-messages></ol>
</provider-websocket>
<provider-websocket socket-url="wss://chat.example.com" ignore-messages listen-for="submit">
  <form><input name="text"><button>Send</button></form>
</provider-websocket>
```

Show the connection state with CSS:

```css
provider-websocket[is-connecting]::before { content: "Connecting…"; }
provider-websocket:not([is-open]) button { opacity: 0.5; }
```

Leave and rejoin from any button:

```html
<button command="--close" commandfor="chat">Leave</button>
<button command="--connect" commandfor="chat">Rejoin</button>
```

### API Reference

<include-content is-active template-ref="/views/api-reference/api-reference.html"></include-content>
