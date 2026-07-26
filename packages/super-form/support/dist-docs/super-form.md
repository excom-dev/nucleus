# `<super-form>`

**Tag:** `<super-form>`

## Installation

`@excom-dev/super-form` v1.0.6

```bash
pnpm add @excom-dev/super-form
```

```bash
npm install @excom-dev/super-form
```

```bash
yarn add @excom-dev/super-form
```

### Import

```ts
import "@excom-dev/super-form";
```

## Guide

```html
<super-form submit-event="input" success-naviation="/sign-up-success">
    <form action="/users-invite" method="post">
        <fieldset name="users">
            <input type="email" name="emailAddress" placeholder="enter your email">
        </fieldset>
        <fieldset name="users">
            <input type="email" name="emailAddress" placeholder="enter your email">
        </fieldset>
    </form>
    <snack-bar class="success">Great sucess</snack-bar>
    <loading-bar></loading-bar>
    <snack-bar class="error"></snack-bar>
</super-form>

```

```css
/* css */
super-form:not([is-loading]) loading-bar {
    display: none;
}
super-form:not([is-success]) snack-bar.success {
    display: none;
}

super-form:not([is-error]) snack-bar.error {
    display: none;
}
```
