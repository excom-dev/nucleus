```html
<div>
    <action-sheet id="my-sheet" disappear-after="3">Great Success!</action-sheet>
    <h1>Scene! Action!</h1>
    <event-trigger trigger-on="super-form-success" trigger-emits="action-sheet-open" target-ref="#my-sheet">
        <super-form>
            <form method="post" action="/user/create">
                <input type="text" name="user.fullName" placeholder="Full Name" />
                <button type="submit">Submit</button>
            </form>
        </super-form>
    </event-trigger>
</div>
```