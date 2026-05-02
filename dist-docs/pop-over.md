# `<pop-over>`

**Tag:** `<pop-over>`

## Installation

`@excom-dev/pop-over` v1.0.3

```bash
pnpm add @excom-dev/pop-over
```

```bash
npm install @excom-dev/pop-over
```

```bash
yarn add @excom-dev/pop-over
```

### Import

```ts
import "@excom-dev/pop-over";
```

```css
@import "@excom-dev/pop-over/pop-over.css";
```

## Guide

```html
<div>
    <a>
        <event-handler listen-for="click" fire-event="pop-over-open" target-ref="#pop-over-1">Link to somewhere</event-handler>
        <pop-over id="pop-over-1" inert position="top">
            <event-handler listen-for="click" fire-event="pop-over-close">X</event-handler>
            I'm Top Tip
        </pop-over>
    </a>
</div>
```
