```html
<content-carousel auto-play="3" slide-animation="fade">
    <event-trigger trigger-emits="content-carousel-back"><</event-trigger>
    <event-trigger trigger-emits="content-carousel-next">></event-trigger>
    <content-carousel-slide>
        <img alt="slide 1" src="/imgs/0">
    </content-carousel-slide>
    <content-carousel-slide is-active>
        <img alt="slide 3" src="/imgs/1">
    </content-carousel-slide>
    <content-carousel-slide>
        <img alt="slide 3" src="/imgs/2">
    </content-carousel-slide>
</content-carousel>
```

Bugs:
- Slide animation: Switching from forward to back or vise versa causes jumpiness where last slide is breifly shown, due to either z-index or hard change of tranformX from 100% to -100%