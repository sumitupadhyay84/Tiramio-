'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Check, CheckSquare, LoaderCircle, Package, RefreshCw } from 'lucide-react';
import { useAdminSession } from '@/components/AdminShell';

const formatPrice = value => `₹${Number(value || 0).toLocaleString('en-IN')}`;

export default function AdminStock() {
  const { authHeaders, handleUnauthorized } = useAdminSession();
  const [products, setProducts] = useState([]);
  const [selected, setSelected] = useState([]);
  const [selectedStatus, setSelectedStatus] = useState('true');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [busyProduct, setBusyProduct] = useState('');
  const [notice, setNotice] = useState(null);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/admin/products', {
        headers: authHeaders(),
        cache: 'no-store',
      });
      if (response.status === 401) return handleUnauthorized();
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Unable to load products.');
      const loadedProducts = Array.isArray(data.products) ? data.products : [];
      setProducts(loadedProducts);
      setSelected(current => current.filter(id => loadedProducts.some(product => product.id === id)));
      setNotice(null);
      return true;
    } catch (error) {
      setNotice({ type: 'error', text: error.message || 'Unable to load products.' });
      return false;
    } finally {
      setLoading(false);
    }
  }, [authHeaders, handleUnauthorized]);

  useEffect(() => { loadProducts(); }, [loadProducts]);

  const selectedAll = products.length > 0 && selected.length === products.length;
  const inStockCount = useMemo(() => products.filter(product => product.isInStock).length, [products]);

  const saveStock = async (payload, successText, productId = '') => {
    setBusy(true);
    setBusyProduct(productId);
    setNotice(null);
    try {
      const response = await fetch('/api/admin/products', {
        method: 'PATCH',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (response.status === 401) return handleUnauthorized();
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Unable to update product availability.');
      const refreshed = await loadProducts();
      setSelected([]);
      if (!refreshed) return;
      setNotice({ type: 'success', text: successText(data.updatedCount) });
    } catch (error) {
      setNotice({ type: 'error', text: error.message || 'Unable to update product availability.' });
    } finally {
      setBusy(false);
      setBusyProduct('');
    }
  };

  const changeOne = (product, isInStock) => {
    saveStock(
      { productId: product.id, isInStock },
      () => `${product.name} marked ${isInStock ? 'in stock' : 'out of stock'}.`,
      product.id,
    );
  };

  const changeAll = isInStock => {
    const status = isInStock ? 'in stock' : 'out of stock';
    if (!window.confirm(`Mark all ${products.length} products ${status}?`)) return;
    saveStock({ all: true, isInStock }, count => `${count} product${count === 1 ? '' : 's'} marked ${status}.`);
  };

  const changeSelected = () => {
    if (!selected.length) {
      setNotice({ type: 'error', text: 'Select at least one product to update.' });
      return;
    }
    const isInStock = selectedStatus === 'true';
    const status = isInStock ? 'in stock' : 'out of stock';
    if (!window.confirm(`Mark ${selected.length} selected product${selected.length === 1 ? '' : 's'} ${status}?`)) return;
    saveStock({ productIds: selected, isInStock }, count => `${count} selected product${count === 1 ? '' : 's'} marked ${status}.`);
  };

  const toggleSelected = id => setSelected(current => current.includes(id)
    ? current.filter(value => value !== id)
    : [...current, id]);

  return (
    <main className="campaign-admin stock-admin">
      <header>
        <div>
          <span>PRODUCT MANAGEMENT</span>
          <h1>Stock Availability</h1>
          <p className="stock-admin-subtitle">Set which Dear Misu boxes are available to order.</p>
        </div>
        <div className="stock-admin-header-actions">
          <button type="button" onClick={loadProducts} disabled={loading || busy}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </header>

      {notice && <div className={`stock-notice ${notice.type}`} role={notice.type === 'error' ? 'alert' : 'status'}>
        {notice.type === 'error' ? <AlertCircle size={16} /> : <Check size={16} />}{notice.text}
      </div>}

      <section className="campaign-admin-panel stock-admin-panel">
        <div className="stock-summary-row">
          <div><Package size={18} /><span><strong>{products.length}</strong> products</span></div>
          <div><span className="stock-summary-dot" /><span><strong>{inStockCount}</strong> in stock</span></div>
          <div><span className="stock-summary-dot is-out" /><span><strong>{products.length - inStockCount}</strong> out of stock</span></div>
        </div>

        <div className="stock-toolbar">
          <label className="stock-select-all">
            <input type="checkbox" checked={selectedAll} onChange={() => setSelected(selectedAll ? [] : products.map(product => product.id))} disabled={loading || !products.length} />
            Select Products
          </label>
          <div className="stock-bulk-actions">
            <button type="button" onClick={() => changeAll(true)} disabled={loading || busy || !products.length}>Mark All In Stock</button>
            <button type="button" onClick={() => changeAll(false)} disabled={loading || busy || !products.length}>Mark All Out of Stock</button>
          </div>
        </div>

        <div className="stock-selected-toolbar">
          <span><CheckSquare size={14} /> {selected.length} selected</span>
          <select value={selectedStatus} onChange={event => setSelectedStatus(event.target.value)} aria-label="Selected product availability">
            <option value="true">In Stock</option>
            <option value="false">Out of Stock</option>
          </select>
          <button type="button" className="stock-update-selected" onClick={changeSelected} disabled={busy || !selected.length}>
            {busy && !busyProduct ? <LoaderCircle size={14} className="stock-spin" /> : null} Update Selected Products
          </button>
        </div>

        {loading ? <div className="stock-loading"><LoaderCircle size={20} className="stock-spin" /> Loading products…</div>
          : !products.length ? <div className="stock-empty"><Package size={22} /><p>No products found.</p></div>
            : <div className="stock-product-list">{products.map(product => (
              <article className={`stock-product-row${product.isActive ? '' : ' is-inactive'}`} key={product.id}>
                <input type="checkbox" checked={selected.includes(product.id)} onChange={() => toggleSelected(product.id)} aria-label={`Select ${product.name}`} disabled={busy} />
                <img src={product.imageUrl || '/images/dearmisu-mini-real.png'} alt={product.name} width={76} height={57} loading="eager" decoding="async" />
                <div className="stock-product-details">
                  <strong>{product.name}</strong>
                  <span>{product.weightGrams ? `${product.weightGrams} g` : 'Size not specified'} · {formatPrice(product.price)}</span>
                  {!product.isActive && <small>Inactive product</small>}
                </div>
                <span className={`stock-status-pill ${product.isInStock ? 'in-stock' : 'out-stock'}`}>
                  {busyProduct === product.id ? <LoaderCircle size={12} className="stock-spin" /> : <i />}
                  {busyProduct === product.id ? 'Saving…' : product.isInStock ? 'In Stock' : 'Out of Stock'}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(product.isInStock)}
                  aria-label={`${product.isInStock ? 'Mark' : 'Restore'} ${product.name} ${product.isInStock ? 'out of stock' : 'in stock'}`}
                  className={`stock-switch ${product.isInStock ? 'is-on' : ''}`}
                  onClick={() => changeOne(product, !product.isInStock)}
                  disabled={busy}
                ><span /></button>
              </article>
            ))}</div>}
      </section>
    </main>
  );
}
