import test from 'node:test';
import assert from 'node:assert/strict';
import stock from '../../src/lib/productStock.cjs';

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
