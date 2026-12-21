# stock-count-reconciler

Paste system stock and counted stock, and get every difference valued, checked against tolerances, and a recount list to download before anything is posted.

**Live page:** https://farizzul0307-afk.github.io/stock-count-reconciler/

- Input: material, description, unit, system quantity, counted quantity, unit price, separated by commas or tabs (so you can paste from a spreadsheet)
- Two tolerances: a percentage of the system quantity and a money value. An item is flagged if it breaks either one, which catches both cheap items that are a little off and an expensive item that is off by one
- Net and gross difference, share of items with no difference, and value accuracy
- Items counted where the system shows none are flagged
- Download the recount list as CSV, largest value first, with an empty column for the second count

## Use it

Open `index.html` in a browser. The sample count of 10 items is invented.

## Tests

The calculations are in `recon.js`, which runs without a browser:

```
node test.js
```

6 tests check parsing (header, quoted commas, tabs, bad rows), the differences and both tolerances, the totals and accuracy figures, the recount CSV, and that floating point rounding does not create false differences.

## Limits

One price per item, no batches or bins. It prepares the decision; posting the differences is done in the ERP.

MIT License.
