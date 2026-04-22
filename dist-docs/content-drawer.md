# `<content-drawer>`

**Tag:** `<content-drawer>`

## Guide

```html
<main>
    <section class="content-drawer-container">
        <!-- other content -->
        <div>
            <h1>
                <content-drawer-anchor target-ref="#my-drawer">Open Drawer</content-drawer-anchor>
            </h1>
        </div>
        <!-- drawer -->
        <content-drawer id="my-drawer" open direction="right">
            <content-drawer-anchor>X</content-drawer-anchor>
            <super-form url="/users-invite" method="POST">
                <form>
                    <input type="text" placeholder="Full Name" name="user.fullName" />
                    <input type="email" placeholder="Email address" name="user.emailAddress" />
                    <button type="submit">Submit</button>
                </form>
            </super-form>
        </content-drawer>
    </section>
</main>
```

TODO:
1. Position:relative styling that moves content over rather than displaying on top
