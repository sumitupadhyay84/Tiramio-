import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const MENU_IMAGES = {
  mini: '/images/dearmisu-mini-real.png',
  classic: '/images/dearmisu-classic-real.png',
  share: '/images/dearmisu-share-real.png',
};

const LEGACY_CARD_IMAGES = new Set([
  '/images/dearmisu-mini-card.webp',
  '/images/dearmisu-classic-card.webp',
  '/images/dearmisu-share-card.webp',
]);

const DEFAULT_PRODUCTS = [
  {
    id: 'mini',
    name: 'Dear Misu Mini',
    weightGrams: null,
    pricePaise: 11900,
    shortDescription: 'Your personal pause. Just enough to make the day sweeter.',
    badge: 'PERSONAL TREAT · SAVE ₹10',
    imageUrl: MENU_IMAGES.mini,
    isActive: true,
    isInStock: true,
    sortOrder: 1,
  },
  {
    id: 'classic',
    name: 'Dear Misu Classic',
    weightGrams: null,
    pricePaise: 17900,
    shortDescription: 'The just-right box for your favourite dessert moment.',
    badge: 'MOST LOVED · SAVE ₹11',
    imageUrl: MENU_IMAGES.classic,
    isActive: true,
    isInStock: true,
    sortOrder: 2,
  },
  {
    id: 'share',
    name: 'Dear Misu Share Box',
    weightGrams: null,
    pricePaise: 23900,
    shortDescription: 'More layers, more spoons, more reasons to gather.',
    badge: 'BEST VALUE · SAVE ₹21',
    imageUrl: MENU_IMAGES.share,
    isActive: true,
    isInStock: true,
    sortOrder: 3,
  },
];

let inMemoryStore = null;
let inMemoryFilePath = '';

function getProductsFilePath() {
  return process.env.PRODUCTS_FILE_PATH || path.join(process.cwd(), 'data', 'products.json');
}

function cloneDefaults() {
  return {
    products: DEFAULT_PRODUCTS.map(product => ({ ...product })),
    auditLogs: [],
  };
}

function normalizeProduct(raw, index = 0) {
  const id = String(raw?.id || raw?.slug || '').trim();
  const pricePaise = Number.isFinite(Number(raw?.pricePaise ?? raw?.price_paise))
    ? Math.max(0, Math.round(Number(raw.pricePaise ?? raw.price_paise)))
    : Math.max(0, Math.round(Number(raw?.price || 0) * 100));
  const rawImageUrl = String(raw?.imageUrl ?? raw?.image_url ?? '/images/tiramisu-hero.jpg');
  const imageUrl = LEGACY_CARD_IMAGES.has(rawImageUrl) && MENU_IMAGES[id] ? MENU_IMAGES[id] : rawImageUrl;
  return {
    id,
    name: String(raw?.name || id).trim(),
    weightGrams: raw?.weightGrams ?? raw?.weight_grams ?? null,
    pricePaise,
    shortDescription: String(raw?.shortDescription ?? raw?.short_description ?? ''),
    badge: String(raw?.badge ?? ''),
    imageUrl,
    isActive: raw?.isActive !== undefined ? Boolean(raw.isActive) : raw?.active !== undefined ? Boolean(raw.active) : true,
    isInStock: raw?.isInStock !== undefined ? Boolean(raw.isInStock) : raw?.is_in_stock !== undefined ? Boolean(raw.is_in_stock) : true,
    sortOrder: Number.isFinite(Number(raw?.sortOrder ?? raw?.sort_order)) ? Number(raw.sortOrder ?? raw.sort_order) : index + 1,
    updatedAt: raw?.updatedAt || raw?.updated_at || null,
  };
}

function normalizeStore(parsed) {
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.products) || !parsed.products.length) {
    return cloneDefaults();
  }
  return {
    products: parsed.products.map((item, idx) => normalizeProduct(item, idx)).filter(item => item.id),
    auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
  };
}

function readProductsStore() {
  const filePath = getProductsFilePath();
  try {
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      const normalized = normalizeStore(parsed);
      inMemoryStore = normalized;
      inMemoryFilePath = filePath;
      return normalized;
    }
    const seeded = cloneDefaults();
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(seeded, null, 2), 'utf8');
    inMemoryStore = seeded;
    inMemoryFilePath = filePath;
    return seeded;
  } catch (error) {
    console.warn('Products file store read notice (using fallback):', error.message);
    if (!inMemoryStore || inMemoryFilePath !== filePath) {
      inMemoryStore = cloneDefaults();
      inMemoryFilePath = filePath;
    }
    return inMemoryStore;
  }
}

function writeProductsStore(store) {
  const filePath = getProductsFilePath();
  inMemoryStore = store;
  inMemoryFilePath = filePath;
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(store, null, 2), 'utf8');
  } catch (error) {
    console.warn('Products file store write notice (kept in memory):', error.message);
  }
}

function toPublicProduct(product) {
  return {
    id: product.id,
    name: product.name,
    price: product.pricePaise / 100,
    weightGrams: product.weightGrams,
    shortDescription: product.shortDescription,
    badge: product.badge,
    imageUrl: product.imageUrl,
    isInStock: Boolean(product.isInStock),
  };
}

function toAdminProduct(product) {
  return {
    id: product.id,
    name: product.name,
    weightGrams: product.weightGrams,
    price: product.pricePaise / 100,
    shortDescription: product.shortDescription,
    badge: product.badge,
    imageUrl: product.imageUrl,
    isActive: Boolean(product.isActive),
    isInStock: Boolean(product.isInStock),
  };
}

export function getPublicProductsFile() {
  const store = readProductsStore();
  return [...store.products]
    .filter(product => product.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
    .map(toPublicProduct);
}

export function getAdminProductsFile() {
  const store = readProductsStore();
  return [...store.products]
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
    .map(toAdminProduct);
}

export function getCatalogProductMapFile() {
  const store = readProductsStore();
  return new Map(store.products.map(product => [product.id, { ...product }]));
}

export function updateProductStockFile({ productIds = [], isInStock, all = false, actorId = 'admin' }) {
  const store = readProductsStore();
  const nextStock = Boolean(isInStock);
  const nowIso = new Date().toISOString();
  const scope = all ? 'all' : productIds.length > 1 ? 'selected' : 'single';
  const changedIds = [];

  if (!all) {
    const byId = new Map(store.products.map(product => [product.id, product]));
    if (productIds.some(id => !byId.has(id))) {
      throw Object.assign(new Error('One or more selected products could not be found.'), { statusCode: 404 });
    }
    for (const id of productIds) {
      const target = byId.get(id);
      const prevStock = Boolean(target.isInStock);
      target.isInStock = nextStock;
      target.updatedAt = nowIso;
      changedIds.push(target.id);
      store.auditLogs.push({
        id: crypto.randomUUID(),
        productSlug: target.id,
        previousInStock: prevStock,
        newInStock: nextStock,
        actorId: String(actorId || 'admin'),
        bulkScope: scope,
        createdAt: nowIso,
      });
    }
  } else {
    for (const product of store.products) {
      const prevStock = Boolean(product.isInStock);
      if (prevStock !== nextStock) {
        product.isInStock = nextStock;
        product.updatedAt = nowIso;
        changedIds.push(product.id);
        store.auditLogs.push({
          id: crypto.randomUUID(),
          productSlug: product.id,
          previousInStock: prevStock,
          newInStock: nextStock,
          actorId: String(actorId || 'admin'),
          bulkScope: scope,
          createdAt: nowIso,
        });
      }
    }
  }

  writeProductsStore(store);
  return { updatedCount: changedIds.length, productIds: changedIds };
}

export function getProductStockAuditLogsFile() {
  return [...readProductsStore().auditLogs];
}
