# `<data-table>`

**Tag:** `<data-table>`

## Installation

`@excom-dev/data-table` v1.0.3

```bash
pnpm add @excom-dev/data-table
```

```bash
npm install @excom-dev/data-table
```

```bash
yarn add @excom-dev/data-table
```

### Import

```ts
import "@excom-dev/data-table";
```

```css
@import "@excom-dev/data-table/data-table.css";
```

## Guide

TODO:

1. Make lifecycles/events so devs can easily hook into them via quark/event listeners
2. Paginate?



```js
// <quark-sheet>
//     data-table {
//         on-data-table-sort: $sortTable;
//         on-event: ["data-th-sort", $sortTable];
//         onEvent("data-th-sort", $sortTable)
//     }
// </quark-sheet>

const sortTable = (e) => {
  const { sortBy, type, data } = e;
  e.preventDefault();

  e.target.emit("data-table-render", {
    detail: data.sort((a, b) => {
      if (type === "number") {
        return sortBy ? a[type] - b[type] : b[type] - a[type];
      } else {
        return sortBy
          ? a[type].localeCompare(b[type])
          : b[type].localeCompare(a[type]);
      }
    }),
  });
};
```

```html
<data-table>
    <!-- 
    Phase 1
    - Listens to the `data-th-sort` event to sort the table.
    - Orchestrate sorting of rows as well as the sort-by attribute of the data-th elements, which is a singleton.
    - Prior to sorting, it fires a `data-th-sorting` event.
    - Converts the tbody into array of elements to sort
    - Sorts the rows
    Phase 2
    - Listens to the `data-th-filter` event to filter the table.
    Phase 3
    - Listens to the `data-th-paginate` event to paginate the table.
    -->
    <thead>
        <data-th type="string">
            <!--
                - Fires the `data-th-sort` event when clicked.
            -->
            Name
        </data-th>
        <data-th type="number" sort-by="asc">
            Age
        </data-th>
        <data-th type="date">
            Birthday
        </data-th>
        <data-th type="boolean">
            Is Married
        </data-th>
    </thead>
    <tbody>
        <tr>
            <td>
                1
            </td>
            <td>
                John
            </td>
            <td>
                Doe
            </td>
            <td>
                25
            </td>
        </tr>
        <tr>
            <td>
                2
            </td>
            <td>
                Jane
            </td>
            <td>
                Doe
            </td>
            <td>
                23
            </td>
        </tr>
    </tbody>
</data-table>

```
