```html
<content-tabs>
    <!-- tabs -->
    <content-tab-header active>
        Orders
    </content-tab-header>
    <content-tab-header>
        Returns
    </content-tab-header>
    <!-- bodies -->
    <content-tab-body active name="orders">
        This tab lists a users orders
    </content-tab-body>
    <content-tab-body name="returns">
        <inert-content lazy-load>
            <template>
                <div>
                    <img src="/abc">
                    This tab lists a users returns!
                </div>
            </template>
        </inert-content>
    </content-tab-body>
</content-tabs>
```