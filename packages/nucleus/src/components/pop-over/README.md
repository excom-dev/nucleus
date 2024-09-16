```html
<div>
    <a>
        <event-trigger input-event="click" output-event="pop-over-open" target-ref="#pop-over-1">Link to somewhere</event-trigger>
        <pop-over id="pop-over-1" inert position="top">
            <event-trigger input-event="click" output-event="pop-over-close">X</event-trigger>
            I'm Top Tip
        </pop-over>
    </a>
</div>
```