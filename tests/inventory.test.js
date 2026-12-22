const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

test('exact sellable quantity can be sold', () => {
  const products = [{ id: 1, stock: 3, reserved: 2 }];
  assert.equal(inventory.check(products, [{ id: 1, qty: 1 }]).ok, true);
  assert.equal(inventory.check(products, [{ id: 1, qty: 2 }]).ok, false);
  inventory.reserve(products, [{ id: 1, qty: 1 }]);
  assert.equal(inventory.getSellableStock(products[0]), 0);
  assert.equal(inventory.check(products, [{ id: 1, qty: 1 }]).ok, false);
});

test('split lines cannot oversell the same product', () => {
  const products = [{ id: 1, stock: 2 }];
  const line = { id: 1, qty: 1 };
  assert.equal(inventory.check(products, [line, line]).ok, true);
  assert.equal(inventory.check(products, [line, line, line]).ok, false);
});

test('cancel restores stock without changing wholesale reservations', () => {
  const db = { products: [{ id: 1, stock: 5, reserved: 2 }], orders: [], nextOrderId: 1 };
  const items = [{ id: 1, qty: 2 }];
  inventory.reserve(db.products, items);
  const order = orders.add(db, { items });
  assert.equal(db.products[0].stock, 3);
  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.equal(db.products[0].stock, 5);
  assert.equal(db.products[0].reserved, 2);
});

test('repeat cancellation has no side effects', () => {
  const db = { products: [{ id: 1, stock: 2, reserved: 1 }], orders: [], nextOrderId: 1,
    customers: [{ id: 7, totalBilled: 100 }] };
  const order = orders.add(db, { items: [{ id: 1, qty: 1 }],
    paymentMode: 'khata', customerId: 7, total: 20 });
  assert.equal(orders.cancel(db, order.id, 'first').ok, true);
  assert.equal(db.customers[0].totalBilled, 80);
  const snapshot = structuredClone(db);
  assert.equal(orders.cancel(db, order.id, 'again').ok, false);
  assert.deepEqual(db, snapshot);
});
