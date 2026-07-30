# data-table

Sortable, filterable tables from plain custom tags — one behavior owner
(`<data-table>` + `<data-th>`), everything else is CSS.

<include-content data-demo="simple"></include-content>

## Features

- **Sort** Click a `<data-th>` to sort by string, number, or date
- **Filter** `filter-value` hides non-matching rows
- **Export** Fire `data-table-export` to download rows as CSV
- **Plain structural tags** `<data-thead>` / `<data-tbody>` / `<data-tr>` /
  `<data-td>` are CSS-only — no registration cost

## Installation

<include-content is-active template-ref="/views/install-section.html"></include-content>

## Usage

Only `<data-table>` and `<data-th>` are registered custom elements.
`<data-thead>`, `<data-tbody>`, `<data-tr>`, `<data-td>`, `<data-tfoot>`,
and `<data-tf>` are plain tags — this package's CSS styles them as
`display: table-*` (or apply the equivalent `.atom-data-*` classes).

```html
<data-table>
  <data-thead>
    <data-tr>
      <data-th column-type="string" sort-by="asc">Name</data-th>
      <data-th column-type="number">Age</data-th>
    </data-tr>
  </data-thead>
  <data-tbody>
    <data-tr><data-td>Ada</data-td><data-td>36</data-td></data-tr>
    <data-tr><data-td>Bea</data-td><data-td>29</data-td></data-tr>
  </data-tbody>
</data-table>
```

`<data-tbody>` is required — sorting and filtering both operate on its
`<data-tr>` children.

### API Reference

<include-content is-active template-ref="/views/api-reference.html"></include-content>

### Examples

#### Sort columns

Click a header to sort; `column-type` (`string` / `number` / `date`) picks
the comparator. `sort-by="asc"` on Name sorts ascending on connect.

<include-content data-demo="simple"></include-content>

#### Filter rows

Set `filter-value` to hide non-matching rows. Matching is case-insensitive
unless `filter-casing` is set. Demo below wires an `<input>` via Quark.

<include-content data-demo="filter"></include-content>

#### Export to CSV

Fire `data-table-export` at the table to download its rows as CSV.

<include-content data-demo="export"></include-content>
