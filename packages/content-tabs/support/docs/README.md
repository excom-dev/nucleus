```html
<content-tabs>
    <!-- tabs -->
    <content-tabs-header active>
        Orders
    </content-tabs-header>
    <content-tabs-header>
        Returns
    </content-tabs-header>
    <!-- bodies -->
    <content-tabs-body active name="orders">
        This tab lists a users orders
    </content-tabs-body>
    <content-tabs-body name="returns">
        <include-content lazy-load>
            <template>
                <div>
                    <img src="/abc">
                    This tab lists a users returns!
                </div>
            </template>
        </include-content>
    </content-tabs-body>
</content-tabs>
```