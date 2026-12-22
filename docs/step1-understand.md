# ShopLedger before Ticket 3

At 68c85a9, this shop bills walk-in and registered customers, applies coupons and calculates GST. Staff can charge purchases to a Khata credit account, record repayments and print invoices. The dashboard tracks orders, stock and reconciliation.

![Order flow](architecture.svg)

## Module map

- server.js serves public assets, mounts four Express routers at /api and renders /orders/:id/invoice.
- config.js supplies the port, shop details, GST slabs, inventory defaults and coupons.
- routes/ handles products, orders, customers and reports.
- lib/ implements pricing, coupons, tax, inventory, orders, ledger, dates, reports, invoices and storage.
- public/ contains the HTML, CSS and browser JavaScript for billing and reporting.
- data/db.json holds products, orders, customers, settlements, ID counters and the audit log.

## Verified by reading the source

1. In public/js/app.js, stepQty and onQtyInput key cartQuantities by productId (the product's id). getSelectedCartItems emits id and qty. The browser posts to /api/orders.
2. In routes/orders.js, POST /orders calls lib/store.js read. It rejects an empty cart and resolves body.items[i].id using lib/inventory.js find against product.id. Each line snapshots id, sku, name, hsn, price and qty. Seed orders also use id. SKU is descriptive, not the lookup key.
3. inventory.check looks up item.id. getSellableStock returns max(0, stock - reserved). The >= comparison rejects even an exact sale with HTTP 409.
4. lib/pricing.js subtotal, lib/coupons.js normalizeCode and validate, then pricing.computeTotals calculate the bill. Pricing carries it.id and uses lib/tax.js getRateForItem and splitCgstSgst. lib/ledger.js findCustomer resolves the customer. For credit sales chargeOrderToKhata updates totalBilled and balance.
5. inventory.reserve finds item.id and subtracts qty from stock. lib/orders.js add increments nextOrderId and appends the dated order with customer, payment, status, lines, coupon and totals. store.appendAudit adds ORDER_CREATED. store.write replaces the JSON document before HTTP 201.
6. POST /api/orders/:id/cancel calls orders.cancel. It rejects missing or already cancelled orders, records status, date and reason, then calls inventory.release. That function searches for item.productId and silently skips normal lines. Even on a match it reduces reserved instead of restoring stock. Khata cancellations call ledger.reverseOrderDebit. The route logs ORDER_CANCELLED and writes only on success.

## Risks and assumptions

- package.json specifies older Express 4 and body-parser 1 ranges without a lockfile. The test script is a placeholder. Installed versions and vulnerabilities were not measured.
- Synchronous whole-file writes block requests. There is no atomic replacement or protection against concurrent writers in other processes. Audit history stops at 100 entries.
- Invalid quantities silently become one, duplicate lines are checked separately and the client can supply order status. A hard-coded admin key is present in config.
- routes/products.js duplicates the default threshold of 10. The catalog highlights two or fewer, while inventory.summarize separates zero from low stock and the audit compares sellable to reorderLevel.
- Business assumptions for Ticket 3: wholesale reservations survive retail cancellation, and all sellable units can be sold. The new list includes depleted products. These policies come from the approved scope. This step used static inspection only.
