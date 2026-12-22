# Ticket 3 | Sell the last unit and restore cancelled sales

## Baseline and reproduction

Before editing either library, node --test tests/characterization.test.js passed 3/3 on Node 22.23.4. Those assertions recorded the defects and the existing retry guard. The file became tests/inventory.test.js after the fix.

| Operation | Before | Required and observed after |
|---|---|---|
| Sell exactly the available quantity | Rejected | Accepted |
| Request more than available | Rejected on one line | Rejected even across split lines |
| Cancel one sold unit | Stock stays at 2 | Stock returns to 3 |
| Cancel again | Rejected, no mutation | Rejected, no mutation |
| Wholesale reservation | 1 | 1 |

Run node tests/reproduce.js. It creates its own JSON fixture, calls the real libraries and reloads the saved order before cancellation. No seed data is needed.

    Step               Before               After
    Initial            stock 3 reserved 1   stock 3 reserved 1
    Sell one           stock 2 reserved 1   stock 2 reserved 1
    Check last unit    ok false             ok true
    Cancel             ok true  stock 2     ok true  stock 3
    Retry              ok false stock 2     ok false stock 3

## Diff review and cause

- lib/inventory.js check used >= against getSellableStock, which already excludes wholesale reservations. Reject only totals above the available amount. Sum by resolved product so two requests for the last unit in a single cart cannot both pass.
- lib/inventory.js release read productId even though routes/orders.js saves id. The lookup skipped every normal line. It also reduced reserved, while reserve deducts physical stock. Resolve id and add the numeric quantity back to stock.
- lib/orders.js cancel retains the early cancelled-status check before release and Khata reversal. Treat absent items as an empty list. The unchanged route returns 400 for a retry without writing or adding an audit entry.
- public/index.html puts a labelled card under the KPIs. public/js/app.js extracts the audit threshold comparison into atReorderLevel and uses it in both views. renderLowStock filters and sorts a copy by sellable quantity, writes names as text and counts depleted products too. loadProducts refreshes the card on startup, sale and cancellation.
- tests/index.js lets Node 22 resolve the directory argument, which initially failed with MODULE_NOT_FOUND. tests/inventory.test.js covers exact and excessive demand, split lines, physical restoration, reservations and a complete state comparison after a repeated Khata cancellation.
- tests/manual-server.js copies the application and data into a fresh directory under tests, binds loopback port 0 and removes the copy on exit. Both shell drivers use curl and seed product 6. The test assumes that SKU still has one sellable unit.
- docs/architecture.svg and docs/step1-understand.md describe the inspected baseline. This file records the change and verification.

## Verification

Install runtime dependencies locally with npm install --no-save --no-package-lock --ignore-scripts --no-audit --no-fund. No package files changed.

- node --test tests/ passed 4/4. node --check passed for all changed JavaScript.
- A Node VM smoke test ran loadProducts with DOM stubs and the seed product quantities. It rendered 4 rows in order 0, 1, 1, 8, including the item exactly at its threshold of 8. Refreshing with an empty array cleared all rows and showed (0). Browser layout was not checked.
- bash tests/verify-manual.sh used port 63418. On Windows the default script policy blocked direct execution. powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File tests/verify-manual.ps1 used port 63473. Both exited successfully with identical output after the port line.

```text
stock=1 sellable=1
Sale 201 order=1009
stock=0 sellable=0
Oversell 409
Cancel 200
stock=1 sellable=1
Retry 400
stock=1 sellable=1
```

The SHA-256 of data/db.json before and after was 378042ACAEF84300A04A1B6EA043A3E279ED0969D76DC1F9DEFFD91D095CEB49. No routes changed. GitHub CLI was signed out, so the clone came from JayanGupta/ShopLedger. Delivery is a local commit with push deferred.
