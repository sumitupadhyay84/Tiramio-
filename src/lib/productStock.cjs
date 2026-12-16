const PRODUCT_ID_RE = /^[a-z0-9-]{1,80}$/;

function validateStockUpdatePayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body) || typeof body.isInStock !== 'boolean') {
    return { ok: false, statusCode: 400, message: 'A valid stock status is required.' };
  }
  if (body.all !== undefined && typeof body.all !== 'boolean') {
    return { ok: false, statusCode: 400, message: 'Choose a valid bulk update mode.' };
  }

  const all = body.all === true;
  if (all && (body.productId !== undefined || body.productIds !== undefined)) {
    return { ok: false, statusCode: 400, message: 'Choose all products or selected products, not both.' };
  }
  if (all) return { ok: true, all, productIds: [], isInStock: body.isInStock };

  if ((body.productId !== undefined) === (body.productIds !== undefined)) {
    return { ok: false, statusCode: 400, message: 'Provide either one product or a selected product list.' };
  }
  const productIds = typeof body.productId === 'string'
    ? [body.productId]
    : Array.isArray(body.productIds) ? body.productIds : [];
  if (!productIds.length || productIds.length > 500 || productIds.some(id => typeof id !== 'string' || !PRODUCT_ID_RE.test(id)) || new Set(productIds).size !== productIds.length) {
    return { ok: false, statusCode: 400, message: 'Select between 1 and 500 valid products.' };
  }
  return { ok: true, all, productIds, isInStock: body.isInStock };
}

function isProductInStock(product) {
  return product?.is_in_stock === true || product?.isInStock === true;
}

module.exports = { validateStockUpdatePayload, isProductInStock };
