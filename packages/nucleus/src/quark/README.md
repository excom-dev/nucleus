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
<provider-fetch id="list-call" api-method="get" api-url="https://pokeapi.co/api/v2/pokemon?limit=10">
    <div id="pokemons-wrapper"></div>
    <template id="pokemon-item">
        <provider-fetch api-method="get" class="pokemon">
            <img />
            <h2></h2>
            <quark-sheet>
                $parent = select(#list-call)
                provider-fetch.pokemon {
                    api-url: &.data.url;
                    $provider-fetch: &;
                    &[success] {
                        h2 {
                            content:  $provider-fetch.response.species.name;
                        }
                        img {
                            src:  $provider-fetch.response.sprites.front_default;
                            alt:  $provider-fetch.response.species.name;
                        }
                    }
                }
            </quark-sheet>
            <style>
                .pokemon h2 {
                    text-transform: capitalize;
                }
            </style>
        </provider-fetch>
    </template>
    <quark-sheet>
        provider-fetch#list-call[success] #pokemons-wrapper {
            html: iterate(#pokemon-item, $host.response.results);
        }
    </quark-sheet>
</provider-fetch>
```


```scss
$random-element = select(#random)

provider-fetch.list {
    $list-fetcher: &;
    &[success] {
        #pokemon-list {
            html: iterate(#detail-template, $list-fetcher.response.results);
            provider-fetch.detail {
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
<provider-fetch id="list-call" api-method="get" api-url="https://pokeapi.co/api/v2/pokemon?limit=10">
    <quark-sheet variables="#my-vars">
        provider-fetch#list-call[success] #pokemons-wrapper {
            on-click: $logAction;
            content: $renderText("yay");
        }
    </quark-sheet>
    <script id="my-vars" type="module">
        export const logAction = (e) => console.log("event happened", e);
        export const renderText = (input) => `we rendered: ${input}`
    </script>
</provider-fetch>
```


Adding classes/listeners?
```scss
provider-fetch#list-call[success] #pokemons-wrapper {
    on-click: (add: $logAction $preventDefault, remove: $somethingElse, toggle: $aToggledHandler);
    class: (add: "red bold", remove: "underline", toggle: "italic big-font");
}
```

selecting elements and iterating:
```scss

provider-fetch.list {
    $random-element: select(#random);
    // with iterate()
    &[success] {
        $response: &.response;
        #pokemon-list {
            content: iterate("/shards/pokemon-item", $buildMyData($response, $random-element.data));
        }
    }

    // with iterate() alternative
    &[success] {
        iterate(#pokemon-list, "/shards/pokemon-item", $buildMyData(&.response, $random-element.data));
    }

    // with @each
    &[success] {
        @each $pokemon in &.response {
            #pokemon-list {
                content: +shard("/shards/pokemon-item", $pokemon);
            }
        }
    }

    // with iterate + js-style lambda
    &[success] {
        #pokemon-list {
            content: iterate("/shards/pokemon-item", &.response, ($pokemon, $index) => {
                $pokemon: $pokemon;
                $pokemonIndex: $index;
                .sighting-name {
                    content: $index + ": " + $pokemon.displayName;
                }
            });
        }
    }

    // with each / lambda
    &[success] {
        #pokemon-list {
            content: @each $pokemon, $index in &.response => shard("/shards/pokemon-item", {
                $pokemon: $pokemon;
                $pokemonIndex: $index;
                .sighting-name {
                    content: $index + ": " + $pokemon.displayName;
                }
            });
        }
    }

    // with each / block
    &[success] {
        #pokemon-list {
            content: @each $pokemon, $index in &.response {
                shard: "/shards/pokemon-item";
                $pokemon: $pokemon;
                $pokemonIndex: $index;
            }
        }
    }

    // @each alternative.0
    &[success] {
        $sightings: $sortSightings(&.response);
        #sighting-list {
            content: @each $sighting, $index in $sightings {
                shard: "/shards/sightings";
                .sighting-name {
                    content: $index + ": " + $sighting.displayName;
                }
                .sighting-distance {
                    content: $toMeters($sighting.distance);
                }
            }
        }
    }

    // @each alternative.1 using `+` to concatenate on .content
    &[success] {
        $sightings: $sortSightings(&.response);
        #sighting-list {
            @each $sighting, $index in $sightings {
                content: +template("/templates/sightings");
                .sighting-name {
                    content: $index + ": " + $sighting.displayName;
                }
                .sighting-distance {
                    content: $toMeters($sighting.distance);
                }
            }
        }
    }

    // @each alternative.2
    &[success] {
        $sightings: $sortSightings(&.response);
        #sighting-list {
            content: @each $sighting, $index in $sightings {
                shard("/shards/sightings", {
                    .sighting-name {
                        content: $index + ": " + $sighting.displayName;
                    }
                    .sighting-distance {
                        content: $toMeters($sighting.distance);
                    }
                });
            }
        }
    }

    // @each alternative.2.1 (using a lambda instead of a block for @each)
    &[success] {
        $sightings: $sortSightings(&.response);
        #sighting-list {
            content: @each $sighting, $index in $sightings => template(
                "/templates/sightings",
                {
                    .sighting-name {
                        content: $index + ": " + $sighting.displayName;
                    }
                    .sighting-distance {
                        content: $toMeters($sighting.distance);
                    }
                }
            )
        }
    }

    // @each alternative.2.2 (@each automatically assumes `content` prop output)
    &[success] {
        $sightings: $sortSightings(&.response);
        #sighting-list {
            @each $sighting, $index in $sightings {
                template: "/shards/sightings";
                .sighting-name {
                    content: $index + ": " + $sighting.displayName;
                }
                .sighting-distance {
                    content: $toMeters($sighting.distance);
                }
            }
        }
    }
}
```

ampersand (&) should refer to element, not selector, since selector may confusingly match other elements in the DOM. For example:

```scss
ul {
    li {
        $myListItem: select(&);
        // granted the `select` function is global, every list item selector will retreive only the first list item
    }
}
```


Consider: the `select` function should only select UP the DOM, not DOWN. Otherwise, it carries a risk of infinite recursion. For example:

```scss
ul li {
    $childAnchor: select(":host > a");
    hidden: !$childAnchor.hidden;
    &[hidden] a {
        hidden: "";
    }
    &:not([hidden]) a {
        hidden: none;
    }
}
```