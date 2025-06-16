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
super-form:not([loading]) loading-bar {
    display: none;
}
super-form:not([success]) snack-bar.success {
    display: none;
}

super-form:not([error]) snack-bar.error {
    display: none;
}
```

```scss
// quark
super-form {
    on-submit: $processSubmit;
    &[error] snack-bar.error {
        // what if snack-bar is sibling to super-form? Or somewhere else in the dom?
        // content: closest('super-form').error;
        content: host.error;
    }
    input[type="credit-card"] {
        on-input: $processInput;
    }
}

```

```json
{
    "user": {
        "emailAddress": "joe@example.com"
    }
}
```

```json
{
    "users": [
        { "emailAddress": "joe@example.com" },
        { "emailAddress": "sam@example.com" }
    ]
}
```

```js
export const processSubmit = ({ payload }) => payload.body = ({
    users: payload.body.users.sort((a, b) => sortAddresses(a.emailAddress, b.emailAddress))
})

export const processInput = ({ target }) => {
    if (target.value.length === 20) {
        try {
            runCreditCardValidation(target.value)
        } catch (e) {
            target.setCustomValidity('Invalid Credit Card Number')
        }
    }
}
```