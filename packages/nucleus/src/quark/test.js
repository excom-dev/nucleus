import { parse } from "scss-parser";

const quark = `
data-fetcher {
    &#list-call[success]{
        #pokemons-wrapper {
            html: iterate(#pokemon-item, $host.response.results);
        }
        #prev-page {
            enabled: $host.response.previous;
        }
        #next-page {
            enabled: $host.response.next;
        }
    }
    &.pokemon {
        url: $host.data.url;
        &[success] {
            h2 {
                content: $host.response.species.name;
            }
            img {
                src: $host.response.sprites.front_default;
                alt: $host.response.species.names[0];
            }
            ul {
                html: iterate(#stat-item, $host.response.stats);
            }
        }
    }
}
`.replace(/\s\s/g, "")

console.log(JSON.stringify(parse(quark)))