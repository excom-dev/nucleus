# TODO
1. Nesting
2. Merging matching rules with specificity


# Ideas

Render...


```scss
.foox {
    content: 'Hey'
}

.foox {
    content: $renderSomething
}

.foo {
    html: '<h1>Hey</h1>'
}

.bar {
    html: $renderSomething
}

.baz {
    template: "#chat-template"
}

.title {
    content: $product.name
}

.title2 {
    content: $sanitize($product.name)
}

product-card {
    dataset: $product;
}

/* spread obj into attrs */
product-card {
    ...$product;
}

product-card {
    /* comes into component cb as ({product, price}) */
    data: $product, $price;
}

a {
    onclick: $userClicked
}

a {
    onclick: "userClicked"
}

a {
    (click): {
        p {
            text: "user clicked on anchor"
        }
    }
}

apollo-fetch[gql-template="products"][success] {
    #products-wrapper {
        html: iterate("/views/product/product-item", $products);
    }
    // or?
    dom-each {
        data: $products;
    }
    @each $product in $products {
        product-card {
            data: $product
        }
    }
}
```

```html
<section id="test">
    <!-- utils picked from file? -->
    <script type="text/quark" utils="../section-utils">
      example-toggle[log] {
          (click): $log, !$error;
      }
    </script>
</section>

<my-component>
    <!-- utils picked off parent? -->
    <script type="text/quark">
      example-toggle[log] {
          (click): $log, !$error;
      }
    </script>
</my-component>

<section>
    <!-- utils picked off API definition, e.g. Quark.registerUtils({x, y, z}) -->
    <script type="text/quark">
      example-toggle[log] {
          (click): $log, !$error;
      }
    </script>
</section>

<section>
    <!-- utils picked off element, e.g. Quark.registerUtils({x, y, z}) -->
    <script type="text/quark" utils="#my-element">
      example-toggle[log] {
          (click): $log, !$error;
      }
    </script>
</section>
```

Example of routing done with Quark + location & page element
```html
<body>
    <x-location href="/products"></x-location>
    <main>
        <x-page template="home"></x-page>
        <x-page template="products"></x-page>
    </main>
    <script type="text/quark">
      x-location[href^="/products"] ~ main x-page[template="products"] {
        active: "";
      }
    </script>
</body>

```

Templating?
```html
<data-fetcher id="list-call" method="GET" url="https://pokeapi.co/api/v2/pokemon?limit=10">
    <div id="pokemons-wrapper"></div>
    <template id="pokemon-item">
        <data-fetcher method="GET" class="pokemon">
            <img />
            <h2></h2>
            <quark-sheet>
                $parent = select(#list-call)
                data-fetcher.pokemon {
                    url: &.data.url;
                    $data-fetcher: &;
                    &[success] {
                        h2 {
                            content:  $data-fetcher.response.species.name;
                        }
                        img {
                            src:  $data-fetcher.response.sprites.front_default;
                            alt:  $data-fetcher.response.species.name;
                        }
                    }
                }
            </quark-sheet>
            <style>
                .pokemon h2 {
                    text-transform: capitalize;
                }
            </style>
        </data-fetcher>
    </template>
    <quark-sheet>
        data-fetcher#list-call[success] #pokemons-wrapper {
            html: iterate(#pokemon-item, $host.response.results);
        }
    </quark-sheet>
</data-fetcher>
```


```scss
$random-element = select(#random)

data-fetcher.list {
    $list-fetcher: &;
    &[success] {
        #pokemon-list {
            html: iterate(#detail-template, $list-fetcher.response.results);
            data-fetcher.detail {
                url: $item.url;

                $detail-fetcher: &;
                &[success] {
                    h2 {
                        content: $detail-fetcher.response.name;
                    }
                    img {
                        src: $detail-fetcher.response.sprite_url;
                        on-click: {
                            src: $detail-fetcher.response.shiny_url;
                        }, $log;
                    }
                }
            }
        }
    }
}
```

Adding handlers?
```html
<data-fetcher id="list-call" method="GET" url="https://pokeapi.co/api/v2/pokemon?limit=10">
    <quark-sheet variables="#my-vars">
        data-fetcher#list-call[success] #pokemons-wrapper {
            on-click: $logAction;
            content: $renderText("yay");
        }
    </quark-sheet>
    <script id="my-vars" type="module">
        export const logAction = (e) => console.log("event happened", e);
        export const renderText = (input) => `we rendered: ${input}`
    </script>
</data-fetcher>
```


Adding classes/listeners?
```scss
data-fetcher#list-call[success] #pokemons-wrapper {
    on-click: (add: $logAction $preventDefault, remove: $somethingElse, toggle: $aToggledHandler);
    class: (add: "red bold", remove: "underline", toggle: "italic big-font");
}
```