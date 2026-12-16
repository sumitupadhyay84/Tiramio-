import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import stock from '../../src/lib/productStock.cjs';
import {
  getAdminProductsFile,
  getProductStockAuditLogsFile,
  getPublicProductsFile,
  updateProductStockFile,
} from '../../src/lib/productsStore.js';
import { createOrder } from '../../src/lib/ordersStore.js';

const { validateStockUpdatePayload, isProductInStock } = stock;

test('stock updates accept one product, selected products, and all products', () => {
  assert.deepEqual(validateStockUpdatePayload({ productId: 'mini', isInStock: false }), {
    ok: true, all: false, productIds: ['mini'], isInStock: false,
  });
  assert.deepEqual(validateStockUpdatePayload({ productIds: ['mini', 'classic'], isInStock: true }), {
    ok: true, all: false, productIds: ['mini', 'classic'], isInStock: true,
  });
  assert.deepEqual(validateStockUpdatePayload({ all: true, isInStock: false }), {
    ok: true, all: true, productIds: [], isInStock: false,
  });
});

test('stock updates reject malformed, ambiguous, duplicate, and oversized payloads', () => {
  for (const payload of [
    null,
    { productId: 'mini', isInStock: 'false' },
    { productId: 'Mini', isInStock: false },
    { productIds: ['mini', 'mini'], isInStock: false },
    { all: true, productIds: ['mini'], isInStock: false },
    { productId: 'mini', productIds: ['classic'], isInStock: false },
    { productIds: Array.from({ length: 501 }, (_, index) => `product-${index}`), isInStock: true },
  ]) {
    assert.equal(validateStockUpdatePayload(payload).ok, false);
  }
});

test('order availability requires an explicit in-stock value', () => {
  assert.equal(isProductInStock({ is_in_stock: true }), true);
  assert.equal(isProductInStock({ is_in_stock: false }), false);
  assert.equal(isProductInStock({}), false);
  assert.equal(isProductInStock({ isInStock: true }), true);
});

test('local product store persists stock toggles, audit logs, and blocks sold-out orders', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dearmisu-products-'));
  const prevPath = process.env.PRODUCTS_FILE_PATH;
  process.env.PRODUCTS_FILE_PATH = path.join(tempDir, 'products.json');

  try {
    const initial = getAdminProductsFile();
    assert.equal(initial.length, 3);
    assert.equal(initial.every(p => p.isInStock), true);
    assert.deepEqual(
      initial.map(p => p.imageUrl),
      ['/images/dearmisu-mini-real.png', '/images/dearmisu-classic-real.png', '/images/dearmisu-share-real.png']
    );

    const singleRes = updateProductStockFile({ productIds: ['mini'], isInStock: false, actorId: 'harsumit@dearmisu.com' });
    assert.deepEqual(singleRes, { updatedCount: 1, productIds: ['mini'] });

    const pubAfter = getPublicProductsFile();
    assert.equal(pubAfter.find(p => p.id === 'mini')?.isInStock, false);
    assert.equal(pubAfter.find(p => p.id === 'classic')?.isInStock, true);

    assert.throws(
      () => createOrder({
        customerName: 'Aarav',
        phone: '9876543210',
        fulfilment: 'Pickup',
        items: [{ productId: 'mini', quantity: 1 }],
      }),
      err => err.statusCode === 409
    );

    const allRes = updateProductStockFile({ all: true, isInStock: true, actorId: 'harsumit@dearmisu.com' });
    assert.deepEqual(allRes, { updatedCount: 1, productIds: ['mini'] });

    assert.throws(
      () => updateProductStockFile({ productIds: ['unknown-box'], isInStock: false, actorId: 'admin' }),
      err => err.statusCode === 404
    );

    const logs = getProductStockAuditLogsFile();
    assert.equal(logs.length, 2);
    assert.equal(logs[0].productSlug, 'mini');
    assert.equal(logs[0].previousInStock, true);
    assert.equal(logs[0].newInStock, false);
    assert.equal(logs[1].bulkScope, 'all');
  } finally {
    if (prevPath === undefined) delete process.env.PRODUCTS_FILE_PATH;
    else process.env.PRODUCTS_FILE_PATH = prevPath;
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
