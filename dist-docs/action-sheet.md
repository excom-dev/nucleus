# `<action-sheet>`

**Tag:** `<action-sheet>`

## Installation

`@excom-dev/action-sheet` v1.0.6

```bash
pnpm add @excom-dev/action-sheet
```

```bash
npm install @excom-dev/action-sheet
```

```bash
yarn add @excom-dev/action-sheet
```

### Import

```ts
import "@excom-dev/action-sheet";
```

```css
@import "@excom-dev/action-sheet/action-sheet.css";
```

## Guide

```html
<div>
    <action-sheet id="my-sheet" disappear-after="3">Great Success!</action-sheet>
    <h1>Scene! Action!</h1>
    <event-handler listen-for="super-form-success" fire-event="action-sheet-open" target-ref="#my-sheet">
        <super-form>
            <form method="post" action="/user/create">
                <input type="text" name="user.fullName" placeholder="Full Name" />
                <button type="submit">Submit</button>
            </form>
        </super-form>
    </event-handler>
</div>
```
