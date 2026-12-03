'use client';

import { useCallback, useEffect, useState } from 'react';
import AdminLogin from './AdminLogin';

const societies = ['Sanctuary', 'Tropical Garden', 'Terrace Home'];
const basePrizes = [
  { discountPercentage: 5, probability: 40, maxWinners: '', isEnabled: true },
  { discountPercentage: 10, probability: 30, maxWinners: '', isEnabled: true },
  { discountPercentage: 15, probability: 20, maxWinners: '', isEnabled: true },
  { discountPercentage: 20, probability: 8, maxWinners: '', isEnabled: true },
  { discountPercentage: 50, probability: 2, maxWinners: 5, isEnabled: true },
];
const blankCampaign = () => {
  const start = new Date(); const end = new Date(start); end.setDate(end.getDate() + 15);
  const dateValue = date => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  return { name: 'Dear Misu – Society Special Spin & Win', startAt: dateValue(start), endAt: dateValue(end), isActive: false, societies, whatsappNumber: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '918433198122', minQuantity: 3, minOrderValue: 1299, maxDiscount: 1100, couponValidityDays: 15, allowStacking: false, prizes: basePrizes };
};

function validateCampaignForm(form) {
  const name = String(form.name || '').trim();
  if (name.length < 3 || name.length > 120 || /[\u0000-\u001f]/.test(name)) return 'Campaign name must be 3 to 120 characters.';
  const startAt = new Date(form.startAt);
  const endAt = new Date(form.endAt);
  if (!Number.isFinite(+startAt) || !Number.isFinite(+endAt) || endAt <= startAt) return 'Choose valid start and end dates. The end must be after the start.';
  const whatsapp = String(form.whatsappNumber || '').replace(/\D/g, '');
  const whatsappInput = String(form.whatsappNumber || '').trim();
  if (!/^[+\d()\s-]{10,24}$/.test(whatsappInput) || whatsappInput.slice(1).includes('+') || whatsapp.length < 10 || whatsapp.length > 15) return 'Enter a WhatsApp number with 10 to 15 digits.';
  const societyList = Array.isArray(form.societies) ? [...new Set(form.societies.map(value => typeof value === 'string' ? value.trim() : '').filter(Boolean))] : [];
  if (!societyList.length || societyList.length > 30 || societyList.some(value => value.length < 2 || value.length > 100 || /[\u0000-\u001f]/.test(value))) return 'Enter 1 to 30 society names, each 2 to 100 characters.';
  const minQuantity = Number(form.minQuantity);
  const minOrderValue = Number(form.minOrderValue);
  const maxDiscount = Number(form.maxDiscount);
  const validity = Number(form.couponValidityDays);
  if (!Number.isInteger(minQuantity) || minQuantity < 1 || minQuantity > 30) return 'Minimum boxes must be between 1 and 30.';
  const minOrderPaise = Math.round(minOrderValue * 100);
  const maxDiscountPaise = Math.round(maxDiscount * 100);
  if (!Number.isFinite(minOrderValue) || !Number.isSafeInteger(minOrderPaise) || minOrderPaise < 0 || minOrderPaise > 2147483647 || !Number.isFinite(maxDiscount) || !Number.isSafeInteger(maxDiscountPaise) || maxDiscountPaise < 0 || maxDiscountPaise > 2147483647) return 'Minimum order and discount cap must be valid amounts.';
  if (!Number.isInteger(validity) || validity < 1 || validity > 365) return 'Coupon validity must be between 1 and 365 days.';
  const prizes = Array.isArray(form.prizes) ? form.prizes : [];
  if (prizes.length < 2) return 'Add at least two prizes.';
  const percentages = prizes.map(prize => Number(prize.discountPercentage));
  if (prizes.some(prize => !prize || typeof prize !== 'object' || !Number.isInteger(Number(prize.discountPercentage)) || Number(prize.discountPercentage) < 1 || Number(prize.discountPercentage) > 100 || !Number.isFinite(Number(prize.probability)) || Number(prize.probability) < 0 || Number(prize.probability) > 100 || (prize.isEnabled != null && typeof prize.isEnabled !== 'boolean') || (prize.maxWinners !== '' && prize.maxWinners != null && (!Number.isInteger(Number(prize.maxWinners)) || Number(prize.maxWinners) < Number(prize.currentWinners || 0) || Number(prize.maxWinners) > 2147483647)))) return 'Check prize percentages, probabilities, and winner caps.';
  if (new Set(percentages).size !== percentages.length) return 'Each prize discount must be unique.';
  const enabled = prizes.filter(prize => prize.isEnabled !== false);
  const totalProbability = enabled.reduce((sum, prize) => sum + Number(prize.probability), 0);
  if (Math.abs(totalProbability - 100) > 0.001) return 'Enabled prize probabilities must total 100%.';
  if (!enabled.some(prize => Number(prize.probability) > 0 && (prize.maxWinners === '' || prize.maxWinners == null || Number(prize.maxWinners) > Number(prize.currentWinners || 0)))) return 'At least one enabled prize must have winners remaining.';
  return '';
}

function getCampaignStatus(campaign) {
  if (!campaign.is_active) return { key: 'inactive', label: 'Inactive' };
  const now = Date.now();
  if (new Date(campaign.start_at).getTime() > now) return { key: 'scheduled', label: 'Scheduled' };
  if (new Date(campaign.end_at).getTime() < now) return { key: 'ended', label: 'Ended' };
  return { key: 'active', label: 'Active' };
}

export default function CampaignAdmin() {
  const [token, setToken] = useState(''); const [campaigns, setCampaigns] = useState([]); const [form, setForm] = useState(blankCampaign);
  const [selectedId, setSelectedId] = useState(''); const [creating, setCreating] = useState(false); const [showDetails, setShowDetails] = useState(false); const [participants, setParticipants] = useState([]); const [analytics, setAnalytics] = useState(null);
  const [search, setSearch] = useState(''); const [societyFilter, setSocietyFilter] = useState(''); const [discountFilter, setDiscountFilter] = useState(''); const [message, setMessage] = useState(''); const [saveFeedback, setSaveFeedback] = useState(null); const [busy, setBusy] = useState(false);
  const headers = useCallback(() => ({ 'content-type': 'application/json', authorization: `Bearer ${token}` }), [token]);
  const refresh = useCallback(async selected => {
    if (!token) return;
    const response = await fetch('/api/admin/campaigns', { headers: headers() }); const data = await response.json();
    if (!response.ok) throw new Error(data.message || 'Campaigns could not be loaded.');
    setCampaigns(data.campaigns); const id = selected || selectedId || (creating ? '' : data.campaigns[0]?.id);
    setSelectedId(id || '');
    if (id) {
      const [p, a] = await Promise.all([
        fetch(`/api/admin/campaigns/${id}/participants?search=${encodeURIComponent(search)}&society=${encodeURIComponent(societyFilter)}&discount=${encodeURIComponent(discountFilter)}`, { headers: headers() }).then(r => r.json()),
        fetch(`/api/admin/campaigns/${id}/analytics`, { headers: headers() }).then(r => r.json()),
      ]);
      setParticipants(p.participants || []); setAnalytics(a);
    }
  }, [creating, headers, search, selectedId, societyFilter, discountFilter, token]);
  useEffect(() => {
    const stored = sessionStorage.getItem('dearmisu_admin_token');
    if (stored) setToken(stored);
  }, []);
  useEffect(() => { if (token) refresh().catch(error => setMessage(error.message)); }, [token, refresh]);
  if (!token) return <AdminLogin redirectPath="/admin/campaigns" />;

  const toLocalDateTime = value => { const date = new Date(value); return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
  const editCampaign = campaign => {
    setCreating(false);
    setShowDetails(true);
    setSelectedId(campaign.id);
    setForm({ name: campaign.name, startAt: toLocalDateTime(campaign.start_at), endAt: toLocalDateTime(campaign.end_at), isActive: campaign.is_active,
      whatsappNumber: campaign.whatsapp_number, minQuantity: campaign.min_quantity, minOrderValue: campaign.min_order_paise / 100, maxDiscount: campaign.max_discount_paise / 100,
      couponValidityDays: campaign.coupon_validity_days, allowStacking: campaign.allow_stacking,
      societies: campaign.societies.map(s => s.name), prizes: campaign.prizes.map(p => ({ discountPercentage: p.discountPercentage, probability: Number(p.probability), maxWinners: p.maxWinners ?? '', isEnabled: p.isEnabled, currentWinners: p.currentWinners })) });
  };
  const deleteCampaignAction = async campaign => {
    if (!window.confirm(`Delete “${campaign.name}”? Campaigns with customer spins cannot be deleted.`)) return;
    setMessage('');
    try {
      const response = await fetch(`/api/admin/campaigns/${campaign.id}`, { method: 'DELETE', headers: headers() });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Campaign could not be deleted.');
      setCampaigns(current => current.filter(item => item.id !== campaign.id));
      if (selectedId === campaign.id) {
        setSelectedId(''); setParticipants([]); setAnalytics(null);
        setShowDetails(false); setCreating(false); setForm(blankCampaign());
      }
      setMessage(data.message || 'Campaign deleted.');
    } catch (error) {
      setMessage(error.message || 'Campaign could not be deleted.');
    }
  };
  const startNewCampaign = () => {
    setCreating(true);
    setShowDetails(true);
    setSelectedId('');
    setForm(blankCampaign());
    setParticipants([]);
    setAnalytics(null);
    setSaveFeedback(null);
    setMessage('');
  };
  const setPrize = (index, key, value) => setForm(old => ({ ...old, prizes: old.prizes.map((prize, i) => i === index ? { ...prize, [key]: value } : prize) }));
  const save = async event => {
    event.preventDefault(); setMessage(''); setSaveFeedback(null);
    const validationMessage = validateCampaignForm(form);
    if (validationMessage) { setSaveFeedback({ type: 'error', message: validationMessage }); return; }
    setBusy(true);
    try {
      const response = await fetch(selectedId ? `/api/admin/campaigns/${selectedId}` : '/api/admin/campaigns', { method: selectedId ? 'PUT' : 'POST', headers: headers(), body: JSON.stringify(form) });
      const data = await response.json(); if (!response.ok) throw new Error(data.message || 'Campaign could not be saved.');
      setCreating(false); setSelectedId(data.id || selectedId); setSaveFeedback({ type: 'success', message: form.isActive ? 'Campaign saved and active. Any other active campaign has been turned off.' : 'Campaign saved as a draft. Turn on Campaign active to show the banner on the homepage.' }); await refresh(data.id || selectedId);
    } catch (error) { setSaveFeedback({ type: 'error', message: error.message || 'Campaign could not be saved.' }); } finally { setBusy(false); }
  };
  const claimAction = async (claimId, action) => {
    const orderReference = action === 'redeem' ? window.prompt('Enter the confirmed Dear Misu order reference:') : '';
    if (action === 'redeem' && !orderReference?.trim()) return;
    const response = await fetch(`/api/admin/campaigns/${selectedId}/claims/${claimId}/${action}`, { method: 'POST', headers: headers(), body: JSON.stringify({ orderReference }) });
    const data = await response.json(); setMessage(data.message || (response.ok ? (action === 'verify' ? 'Claim verified.' : 'Coupon redeemed.') : 'Action failed.'));
    if (response.ok) refresh(selectedId).catch(error => setMessage(error.message));
  };
  const signOut = () => { sessionStorage.removeItem('dearmisu_admin_token'); setToken(''); };
  const exportCsv = async () => {
    const response = await fetch(`/api/admin/campaigns/${selectedId}/export`, { headers: headers() });
    if (!response.ok) { setMessage('Export failed.'); return; }
    const url = URL.createObjectURL(await response.blob()); const link = document.createElement('a'); link.href = url; link.download = 'society-campaign.csv'; link.click(); URL.revokeObjectURL(url);
  };
  const filterSocieties = (campaigns.find(item => item.id === selectedId)?.societies || form.societies).map(item => typeof item === 'string' ? item : item.name);

  return <main className="campaign-admin">
    <header><div><span>DEAR MISU · ADMIN</span><h1>Campaign management</h1></div><div className="campaign-admin-header-actions"><button type="button" className="campaign-admin-create" onClick={startNewCampaign}>Create campaign</button>{showDetails && <button type="button" className="campaign-admin-back" onClick={() => { setShowDetails(false); setCreating(false); }}>Back to campaigns</button>}<a className="campaign-admin-back" href="/admin/reviews">Back to admin</a><button type="button" onClick={signOut}>Sign out</button></div></header>
    {message && <p className="campaign-admin-message" role="status">{message}</p>}
    <section className="campaign-admin-panel campaign-existing-panel" aria-labelledby="existing-campaigns-title">
      <div className="campaign-admin-title"><h2 id="existing-campaigns-title">Existing campaigns</h2><span className="campaign-existing-count">{campaigns.length}</span></div>
      {campaigns.length ? <div className="campaign-existing-list"><div className="campaign-existing-header" role="row"><span role="columnheader">Campaign</span><span role="columnheader">Status</span><span role="columnheader">Details</span><span role="columnheader">Action</span></div>{campaigns.map(campaign => {
        const status = getCampaignStatus(campaign);
        return <article className="campaign-existing-row" key={campaign.id}>
          <div className="campaign-existing-name"><strong>{campaign.name}</strong><span>{new Date(campaign.start_at).toLocaleDateString('en-IN')} – {new Date(campaign.end_at).toLocaleDateString('en-IN')}</span></div>
          <span className={`campaign-status-badge campaign-status-${status.key}`}>{status.label}</span>
          <span className="campaign-existing-prizes">{campaign.prizes?.length || 0} prizes · {campaign.societies?.length || 0} societies</span>
          <div className="campaign-existing-actions"><button type="button" onClick={() => editCampaign(campaign)}>View campaign</button><button type="button" className="campaign-delete-button" onClick={() => deleteCampaignAction(campaign)}>Delete</button></div>
        </article>;
      })}</div> : <p className="campaign-existing-empty">No campaigns yet. Select Create campaign to add one.</p>}
    </section>
    {showDetails && <div className={`campaign-admin-layout${creating ? ' campaign-admin-layout-create' : ''}`}>
      <section className="campaign-admin-panel campaign-admin-editor">
        <div className="campaign-admin-title"><h2>{creating ? 'New campaign' : 'Campaign settings'}</h2></div>
        {!creating && campaigns.length > 0 && <label>Existing campaign<select value={selectedId} onChange={event => { const campaign = campaigns.find(item => item.id === event.target.value); if (campaign) editCampaign(campaign); }}><option value="">Select campaign</option>{campaigns.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
        <form onSubmit={save} noValidate>
          <label>Campaign name<input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required /></label>
          <div className="campaign-admin-grid"><label>Starts<input type="datetime-local" value={form.startAt} onChange={e => setForm({ ...form, startAt: e.target.value })} required /></label><label>Ends<input type="datetime-local" value={form.endAt} onChange={e => setForm({ ...form, endAt: e.target.value })} required /></label></div>
          <label className="campaign-check"><input type="checkbox" checked={form.isActive} onChange={e => setForm({ ...form, isActive: e.target.checked })} /> Campaign active</label><p className="campaign-active-help">Turn this on to display the Spin &amp; Win banner during the campaign dates. Only one campaign can be active at a time; activating this one turns the others off.</p>
          <label>Official WhatsApp number<input value={form.whatsappNumber} onChange={e => setForm({ ...form, whatsappNumber: e.target.value })} required /></label>
          <label>Participating societies<input value={form.societies.join(', ')} onChange={e => setForm({ ...form, societies: e.target.value.split(',').map(item => item.trim()).filter(Boolean) })} placeholder="Sanctuary, Tropical Garden, Terrace Home" required /><small>Separate society names with commas.</small></label>
          <div className="campaign-admin-grid"><label>Minimum boxes<input type="number" min="1" value={form.minQuantity} onChange={e => setForm({ ...form, minQuantity: Number(e.target.value) })} /></label><label>Minimum order (₹)<input type="number" min="0" value={form.minOrderValue} onChange={e => setForm({ ...form, minOrderValue: Number(e.target.value) })} /></label><label>Discount cap (₹)<input type="number" min="0" value={form.maxDiscount} onChange={e => setForm({ ...form, maxDiscount: Number(e.target.value) })} /></label><label>Coupon validity (days)<input type="number" min="1" value={form.couponValidityDays} onChange={e => setForm({ ...form, couponValidityDays: Number(e.target.value) })} /></label></div>
          <label className="campaign-check"><input type="checkbox" checked={form.allowStacking} onChange={e => setForm({ ...form, allowStacking: e.target.checked })} /> Allow coupon stacking</label>
          <fieldset><legend>Prizes · probability must total 100%</legend><div className="campaign-prize-head"><span>Discount</span><span>Odds</span><span>Max</span><span>Winners</span><span>On</span></div>{form.prizes.map((prize, index) => <div className="campaign-prize-row" key={index}><input aria-label="Discount percentage" type="number" min="1" max="100" value={prize.discountPercentage} disabled={Number(prize.currentWinners) > 0} onChange={e => setPrize(index, 'discountPercentage', Number(e.target.value))} /><input aria-label={`${prize.discountPercentage}% probability`} type="number" min="0" max="100" step="0.1" value={prize.probability} onChange={e => setPrize(index, 'probability', Number(e.target.value))} /><input aria-label={`${prize.discountPercentage}% cap`} type="number" min="0" value={prize.maxWinners} onChange={e => setPrize(index, 'maxWinners', e.target.value)} placeholder="∞" /><span>{prize.currentWinners || 0}</span><input aria-label={`${prize.discountPercentage}% enabled`} type="checkbox" checked={prize.isEnabled} onChange={e => setPrize(index, 'isEnabled', e.target.checked)} /></div>)}</fieldset>
          {saveFeedback && <p className="campaign-save-feedback" data-state={saveFeedback.type} role={saveFeedback.type === 'error' ? 'alert' : 'status'}>{saveFeedback.message}</p>}
          <button type="submit" className="campaign-admin-save" disabled={busy}>{busy ? 'Saving…' : 'Save campaign'}</button>
        </form>
      </section>
      {!creating && <section className="campaign-admin-panel campaign-admin-data">
        <div className="campaign-admin-title"><h2>Participants & analytics</h2>{selectedId && <button type="button" onClick={exportCsv}>Export CSV</button>}</div>
        {analytics && <div className="campaign-stat-grid">{[['Visits',analytics.metrics?.visits],['Submissions',analytics.metrics?.mobile_submissions],['Valid numbers',analytics.metrics?.valid_mobile_submissions],['Invalid attempts',analytics.metrics?.invalid_mobile_attempts],['Spins',analytics.spins],['Claim clicks',analytics.metrics?.claim_button_clicks],['Enquiries',analytics.enquiries],['Verified claims',analytics.verified_claims],['Redeemed',analytics.redeemed],['Expired',analytics.expired]].map(([name,value]) => <div key={name}><strong>{value || 0}</strong><span>{name}</span></div>)}</div>}
        {analytics && <p className="campaign-analytics-detail">Societies: {analytics.societies?.map(item => `${item.society} ${item.count}`).join(' · ') || 'No entries'}<br />Prizes: {analytics.prizes?.map(item => `${item.discount_percentage}% ${item.count}`).join(' · ') || 'No entries'}</p>}
        <label>Search by mobile or coupon<input value={search} onChange={e => setSearch(e.target.value)} placeholder="+919876543210 or MISU-…" /></label>
        <div className="campaign-admin-grid"><label>Filter society<select value={societyFilter} onChange={e => setSocietyFilter(e.target.value)}><option value="">All societies</option>{filterSocieties.map(s => <option key={s}>{s}</option>)}</select></label><label>Filter discount<select value={discountFilter} onChange={e => setDiscountFilter(e.target.value)}><option value="">All prizes</option>{[...new Set(campaigns.find(item => item.id === selectedId)?.prizes.map(prize => prize.discountPercentage) || [5,10,15,20,50])].sort((a,b) => a-b).map(value => <option key={value}>{value}</option>)}</select></label></div>
        <div className="campaign-participant-list">{participants.map(item => <article key={item.id}><div><strong>{item.mobile}</strong><span>{item.society} · {item.discount_percentage}% · {item.coupon_code}</span><small>{new Date(item.spun_at).toLocaleString()} · Claim: {item.claim_status} · Redemption: {item.redemption_status}</small>{item.claims.map(claim => <small key={claim.id}>{claim.name || 'Customer'} · Flat {claim.flatNumber || '—'} · {claim.status} · {claim.fulfilment} {claim.address ? `· ${claim.address}` : ''} · qty {claim.quantity} · {claim.products?.map(product => `${product.name} × ${product.quantity}`).join(', ')} · subtotal ₹{(claim.subtotalPaise / 100).toFixed(2)} · discount ₹{(claim.discountPaise / 100).toFixed(2)} · total ₹{(claim.finalPaise / 100).toFixed(2)} {claim.notes ? `· ${claim.notes}` : ''} {claim.status === 'PENDING_CONFIRMATION' && <button type="button" onClick={() => claimAction(claim.id,'verify')}>Verify</button>} {claim.status === 'VERIFIED' && item.redemption_status === 'AVAILABLE' && <button type="button" onClick={() => claimAction(claim.id,'redeem')}>Redeem</button>}</small>)}</div></article>)}{!participants.length && <p>No participants found.</p>}</div>
      </section>}
    </div>}
  </main>;
}
