const fs = require('node:fs');
const path = require('node:path');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

const dir = fs.mkdtempSync(path.join(__dirname, 'repro-'));
const file = path.join(dir, 'fixture.json');
try {
  fs.writeFileSync(file, JSON.stringify({
    products: [{ id: 1, stock: 3, reserved: 1 }], orders: [], nextOrderId: 1
  }));
  const db = JSON.parse(fs.readFileSync(file));
  const items = [{ id: 1, qty: 1 }];
  console.log('Start', db.products[0]);
  if (!inventory.check(db.products, items).ok) throw Error('First sale failed');
  inventory.reserve(db.products, items);
  const order = orders.add(db, { items });
  fs.writeFileSync(file, JSON.stringify(db));
  console.log('Sold one', db.products[0]);
  console.log('Last unit', inventory.check(db.products, items));
  const saved = JSON.parse(fs.readFileSync(file));
  for (const action of ['Cancel', 'Retry']) {
    const result = orders.cancel(saved, order.id);
    console.log(action, result.ok, saved.products[0]);
  }
} finally {
  fs.unlinkSync(file);
  fs.rmdirSync(dir);
}
