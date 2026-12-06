import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  assertCampaignClaimCanRedeem,
  assertCampaignClaimCanVerify,
  assertCampaignCouponAvailable,
  chooseWeightedPrize,
  normalizeCampaignFlatNumber,
  normalizeIndianMobile,
} from './campaignRules.mjs';

const IS_SERVERLESS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);

function getStorePaths() {
  const bundledFile = path.join(process.cwd(), 'data', 'campaigns.json');
  const dataDir = IS_SERVERLESS ? path.join('/tmp', 'tiramio-data') : path.join(process.cwd(), 'data');
  return {
    bundledFile,
    dataDir,
    campaignsFile: path.join(dataDir, 'campaigns.json'),
  };
}

const CAMPAIGN_FALLBACK_PRODUCTS = [
  { id: 'mini', name: 'Dear Misu Mini', price_paise: 11900, imageUrl: '/images/dearmisu-mini-card.webp', shortDescription: 'Your personal pause. Just enough to make the day sweeter.' },
  { id: 'classic', name: 'Dear Misu Classic', price_paise: 17900, imageUrl: '/images/dearmisu-classic-card.webp', shortDescription: 'The just-right box for your favourite dessert moment.' },
  { id: 'share', name: 'Dear Misu Share Box', price_paise: 22900, imageUrl: '/images/dearmisu-share-card.webp', shortDescription: 'More layers, more spoons, more reasons to gather.' },
];

const EMPTY_STORE = () => ({
  campaigns: [],
  societies: [],
  prizes: [],
  entries: [],
  coupons: [],
  enquiries: [],
  auditLogs: [],
  metrics: {},
});

let inMemoryStore = null;
let inMemoryFileKey = '';
let memoryOnly = false;

function normalizeStoreShape(parsed) {
  const base = EMPTY_STORE();
  if (!parsed || typeof parsed !== 'object') return base;
  return {
    campaigns: Array.isArray(parsed.campaigns) ? parsed.campaigns : [],
    societies: Array.isArray(parsed.societies) ? parsed.societies : [],
    prizes: Array.isArray(parsed.prizes) ? parsed.prizes : [],
    entries: Array.isArray(parsed.entries) ? parsed.entries : [],
    coupons: Array.isArray(parsed.coupons) ? parsed.coupons : [],
    enquiries: Array.isArray(parsed.enquiries) ? parsed.enquiries : [],
    auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
    metrics: parsed.metrics && typeof parsed.metrics === 'object' && !Array.isArray(parsed.metrics) ? parsed.metrics : {},
  };
}

function initStore() {
  const { bundledFile, dataDir, campaignsFile } = getStorePaths();
  try {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    if (!fs.existsSync(campaignsFile)) {
      if (fs.existsSync(bundledFile)) {
        fs.writeFileSync(campaignsFile, fs.readFileSync(bundledFile, 'utf-8'), 'utf-8');
        return;
      }
      fs.writeFileSync(campaignsFile, JSON.stringify(EMPTY_STORE(), null, 2), 'utf-8');
    }
  } catch (err) {
    console.warn('Campaigns store init notice (in-memory fallback):', err.message);
  }
}

function readStore() {
  const { bundledFile, campaignsFile } = getStorePaths();
  if (memoryOnly && inMemoryStore && inMemoryFileKey === campaignsFile) {
    return inMemoryStore;
  }
  try {
    initStore();
    if (fs.existsSync(campaignsFile)) {
      inMemoryStore = normalizeStoreShape(JSON.parse(fs.readFileSync(campaignsFile, 'utf-8')));
      inMemoryFileKey = campaignsFile;
      return inMemoryStore;
    }
    if (fs.existsSync(bundledFile)) {
      inMemoryStore = normalizeStoreShape(JSON.parse(fs.readFileSync(bundledFile, 'utf-8')));
      inMemoryFileKey = campaignsFile;
      return inMemoryStore;
    }
  } catch (err) {
    console.error('Error reading campaigns file:', err);
  }
  if (!inMemoryStore || inMemoryFileKey !== campaignsFile) {
    inMemoryStore = EMPTY_STORE();
    inMemoryFileKey = campaignsFile;
  }
  return inMemoryStore;
}

function writeStore(store) {
  const { campaignsFile } = getStorePaths();
  inMemoryStore = store;
  inMemoryFileKey = campaignsFile;
  try {
    initStore();
    fs.writeFileSync(campaignsFile, JSON.stringify(store, null, 2), 'utf-8');
    memoryOnly = false;
  } catch (err) {
    memoryOnly = true;
    console.warn('Campaigns write notice (saved in memory):', err.message);
  }
}

function effectiveRedemptionStatus(coupon, nowMs = Date.now()) {
  if (coupon.redemption_status === 'AVAILABLE' && new Date(coupon.expires_at).getTime() < nowMs) {
    return 'EXPIRED';
  }
  return coupon.redemption_status;
}

function toPublicEntry(entry, prize, coupon) {
  if (!entry || !prize || !coupon) return null;
  return {
    mobile: entry.mobile,
    society: entry.society,
    discountPercentage: Number(prize.discount_percentage),
    couponCode: coupon.code || entry.coupon_code,
    spunAt: entry.spun_at,
    expiresAt: coupon.expires_at,
    claimStatus: coupon.claim_status,
    redemptionStatus: effectiveRedemptionStatus(coupon),
  };
}

export function getActiveCampaignFile() {
  const store = readStore();
  const now = Date.now();
  const candidates = store.campaigns
    .filter(c => c.is_active && new Date(c.start_at).getTime() <= now && new Date(c.end_at).getTime() >= now)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  for (const row of candidates) {
    const eligiblePrizes = store.prizes
      .filter(p => p.campaign_id === row.id && p.is_enabled && (p.max_winners == null || Number(p.current_winners) < Number(p.max_winners)))
      .sort((a, b) => Number(a.discount_percentage) - Number(b.discount_percentage));
    if (!eligiblePrizes.length) continue;
    const societies = store.societies
      .filter(s => s.campaign_id === row.id)
      .map(s => s.name)
      .sort((a, b) => a.localeCompare(b));
    return {
      id: row.id,
      name: row.name,
      startAt: row.start_at,
      endAt: row.end_at,
      societies,
      prizes: eligiblePrizes.map(p => ({ discountPercentage: Number(p.discount_percentage) })),
      minQuantity: row.min_quantity,
      minOrderValue: row.min_order_paise / 100,
      maxDiscount: row.max_discount_paise / 100,
    };
  }
  return null;
}

export function recordCampaignMetricFile(campaignId, metric, amount = 1) {
  const allowed = new Set(['VISITS', 'MOBILE_SUBMISSIONS', 'VALID_MOBILE_SUBMISSIONS', 'INVALID_MOBILE_ATTEMPTS', 'CLAIM_BUTTON_CLICKS']);
  if (!allowed.has(metric)) return;
  const store = readStore();
  if (!store.campaigns.some(c => c.id === campaignId)) return;
  if (!store.metrics[campaignId]) store.metrics[campaignId] = {};
  store.metrics[campaignId][metric] = Number(store.metrics[campaignId][metric] || 0) + amount;
  writeStore(store);
}

export function getEntryFile(campaignId, mobile) {
  const store = readStore();
  const entry = store.entries.find(e => e.campaign_id === campaignId && e.mobile === mobile);
  if (!entry) return null;
  const prize = store.prizes.find(p => p.id === entry.prize_id);
  const coupon = store.coupons.find(c => c.entry_id === entry.id);
  return toPublicEntry(entry, prize, coupon);
}

export function getEntryByCouponFile(campaignId, couponCode) {
  const store = readStore();
  const target = String(couponCode || '').trim().toUpperCase();
  const coupon = store.coupons.find(c => String(c.code || '').toUpperCase() === target);
  if (!coupon) return null;
  const entry = store.entries.find(e => e.id === coupon.entry_id && e.campaign_id === campaignId);
  if (!entry) return null;
  const prize = store.prizes.find(p => p.id === entry.prize_id);
  return toPublicEntry(entry, prize, coupon);
}

export function spinCampaignFile({ campaignId, mobileInput, society }) {
  const mobile = normalizeIndianMobile(mobileInput);
  if (!mobile) throw Object.assign(new Error('Enter a valid 10-digit Indian mobile number.'), { statusCode: 400 });

  const store = readStore();
  const campaign = store.campaigns.find(c => c.id === campaignId);
  const now = new Date();
  if (!campaign || !campaign.is_active || new Date(campaign.start_at) > now || new Date(campaign.end_at) < now) {
    throw Object.assign(new Error('This campaign is not active.'), { statusCode: 404 });
  }
  if (!store.societies.some(s => s.campaign_id === campaignId && s.name === society)) {
    throw Object.assign(new Error('Choose a participating society.'), { statusCode: 400 });
  }
  if (store.entries.some(e => e.campaign_id === campaignId && e.mobile === mobile)) {
    return { alreadyPlayed: true };
  }

  const prizeRows = store.prizes
    .filter(p => p.campaign_id === campaignId && p.is_enabled)
    .sort((a, b) => Number(a.discount_percentage) - Number(b.discount_percentage));
  const prize = chooseWeightedPrize(prizeRows);
  if (!prize) throw Object.assign(new Error('This campaign has no prizes available.'), { statusCode: 409 });

  const code = `MISU-${crypto.randomBytes(10).toString('hex').toUpperCase()}`;
  const nowIso = now.toISOString();
  const expiresAt = new Date(now.getTime() + Number(campaign.coupon_validity_days) * 86400000).toISOString();

  const entry = {
    id: crypto.randomUUID(),
    campaign_id: campaignId,
    mobile,
    society,
    prize_id: prize.id,
    coupon_code: code,
    spun_at: nowIso,
  };
  prize.current_winners = Number(prize.current_winners || 0) + 1;

  const coupon = {
    id: crypto.randomUUID(),
    entry_id: entry.id,
    code,
    claim_status: 'NOT_CLAIMED',
    redemption_status: 'AVAILABLE',
    expires_at: expiresAt,
    redeemed_at: null,
    order_reference: null,
    redeemed_discount_paise: null,
    created_at: nowIso,
  };

  store.entries.push(entry);
  store.coupons.push(coupon);
  writeStore(store);

  return { entry: toPublicEntry(entry, prize, coupon), alreadyPlayed: false };
}

export function getCampaignProductsFile() {
  return CAMPAIGN_FALLBACK_PRODUCTS.map(row => ({ ...row, price: row.price_paise / 100 }));
}

export function createCampaignEnquiryFile({ campaignId, body }) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw Object.assign(new Error('Check your reward request.'), { statusCode: 400 });
  }
  const mobile = normalizeIndianMobile(body.mobile);
  if (!mobile) throw Object.assign(new Error('Enter a valid Indian mobile number.'), { statusCode: 400 });
  const flatNumber = normalizeCampaignFlatNumber(body.flatNumber);
  if (!flatNumber) throw Object.assign(new Error('Enter a valid flat number (1–30 characters).'), { statusCode: 400 });
  const customerName = typeof body.customerName === 'string' ? body.customerName.trim() : '';
  const fulfilment = body.fulfilment;
  const address = typeof body.address === 'string' ? body.address.trim() : '';
  const notes = body.notes == null ? '' : typeof body.notes === 'string' ? body.notes.trim() : null;
  const couponCode = typeof body.couponCode === 'string' ? body.couponCode.trim().toUpperCase() : '';
  if (customerName.length < 2 || customerName.length > 100 || /[\u0000-\u001f]/.test(customerName)) {
    throw Object.assign(new Error('Enter a valid name between 2 and 100 characters.'), { statusCode: 400 });
  }
  if (fulfilment !== 'Pickup' && fulfilment !== 'Delivery') {
    throw Object.assign(new Error('Choose pickup or delivery.'), { statusCode: 400 });
  }
  if (address.length > 500) {
    throw Object.assign(new Error('Delivery address must be 500 characters or fewer.'), { statusCode: 400 });
  }
  if (fulfilment === 'Delivery' && !address) {
    throw Object.assign(new Error('Enter your delivery address.'), { statusCode: 400 });
  }
  if (notes == null || notes.length > 500) {
    throw Object.assign(new Error('Instructions must be 500 characters or fewer.'), { statusCode: 400 });
  }
  if (!/^MISU-[A-F0-9]{20}$/.test(couponCode)) {
    throw Object.assign(new Error('Enter a valid Misu coupon code.'), { statusCode: 400 });
  }
  if (!Array.isArray(body.items) || !body.items.length || body.items.length > 10) {
    throw Object.assign(new Error('Choose products for your reward.'), { statusCode: 400 });
  }

  const store = readStore();
  const now = new Date();
  const campaign = store.campaigns.find(c => c.id === campaignId);
  if (!campaign || !campaign.is_active || new Date(campaign.start_at) > now || new Date(campaign.end_at) < now) {
    throw Object.assign(new Error('This campaign is not active.'), { statusCode: 404 });
  }

  const coupon = store.coupons.find(c => c.code === couponCode);
  const entry = coupon ? store.entries.find(e => e.id === coupon.entry_id) : null;
  const prize = entry ? store.prizes.find(p => p.id === entry.prize_id) : null;
  if (!coupon || !entry || !prize || entry.campaign_id !== campaignId || entry.mobile !== mobile) {
    throw Object.assign(new Error('Coupon does not belong to this mobile number.'), { statusCode: 403 });
  }
  assertCampaignCouponAvailable(coupon);
  if (!campaign.allow_stacking && body.stacking) {
    throw Object.assign(new Error('Coupon stacking is unavailable.'), { statusCode: 400 });
  }
  const selectedSociety = String(body.society || entry.society);
  if (!store.societies.some(s => s.campaign_id === campaignId && s.name === selectedSociety)) {
    throw Object.assign(new Error('Choose a participating society.'), { statusCode: 400 });
  }
  if (store.enquiries.some(q => q.coupon_id === coupon.id)) {
    throw Object.assign(new Error('A WhatsApp reward request has already been saved for this coupon.'), { statusCode: 409 });
  }
  if (body.items.some(item => !item || typeof item !== 'object' || !/^[a-z0-9-]{1,80}$/.test(String(item.productId || '')))) {
    throw Object.assign(new Error('Check the selected products.'), { statusCode: 400 });
  }
  const slugs = [...new Set(body.items.map(item => String(item.productId)))];
  if (slugs.length !== body.items.length) {
    throw Object.assign(new Error('Each product can only appear once.'), { statusCode: 400 });
  }
  const productMap = new Map(CAMPAIGN_FALLBACK_PRODUCTS.map(p => [p.id, p]));
  const items = body.items.map(item => {
    const quantity = Number(item.quantity);
    const product = productMap.get(String(item.productId));
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 30 || !product) {
      throw Object.assign(new Error('Check product quantities.'), { statusCode: 400 });
    }
    return {
      productId: product.id,
      name: product.name,
      quantity,
      unitPricePaise: product.price_paise,
      imageUrl: product.imageUrl,
    };
  });
  const quantity = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce((sum, item) => sum + item.unitPricePaise * item.quantity, 0);
  if (quantity < campaign.min_quantity) {
    throw Object.assign(new Error(`Minimum order: ${campaign.min_quantity} boxes.`), { statusCode: 400 });
  }
  if (!Number.isSafeInteger(subtotal) || subtotal > 2_147_483_647) {
    throw Object.assign(new Error('The selected order total is above the supported limit.'), { statusCode: 400 });
  }
  const discount = Math.min(Math.floor(subtotal * Number(prize.discount_percentage) / 100), campaign.max_discount_paise);
  const final = Math.max(0, subtotal - discount);

  const nowIso = now.toISOString();
  const enquiry = {
    id: crypto.randomUUID(),
    campaign_id: campaignId,
    coupon_id: coupon.id,
    customer_name: customerName,
    mobile,
    society: selectedSociety,
    flat_number: flatNumber,
    selected_products: items,
    fulfilment,
    delivery_address: fulfilment === 'Delivery' ? address : null,
    notes: notes || null,
    subtotal_paise: subtotal,
    discount_paise: discount,
    final_paise: final,
    status: 'PENDING_CONFIRMATION',
    whatsapp_redirected_at: nowIso,
    created_at: nowIso,
  };
  store.enquiries.push(enquiry);
  if (coupon.redemption_status !== 'REDEEMED') {
    coupon.claim_status = 'PENDING_CONFIRMATION';
  }
  writeStore(store);

  const formatRupees = paise => `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
  const itemLines = items.map(item => `${item.name} — ${item.quantity}`).join('\n');
  const message = `Hello Dear Misu!\n\nI want to claim my Society Special Spin & Win reward.\n\nCustomer Name: ${customerName}\nMobile Number: ${mobile}\nSociety: ${selectedSociety}\nFlat Number: ${flatNumber}\nWinning Discount: ${prize.discount_percentage}%\nCoupon ID: ${coupon.code}\n\nSelected Boxes:\n${itemLines}\n\nTotal Quantity: ${quantity}\nSubtotal: ${formatRupees(subtotal)}\nDiscount: ${formatRupees(discount)}\nEstimated Total: ${formatRupees(final)}\n\nI would love to order my favourite Misu!`;
  const whatsappNumber = String(campaign.whatsapp_number).replace(/\D/g, '');
  const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;

  return { enquiryId: enquiry.id, whatsappUrl, amounts: { subtotal: subtotal / 100, discount: discount / 100, total: final / 100 } };
}

export function adminListCampaignsFile() {
  const store = readStore();
  return [...store.campaigns]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .map(campaign => ({
      ...campaign,
      societies: store.societies
        .filter(s => s.campaign_id === campaign.id)
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(s => ({ id: s.id, name: s.name })),
      prizes: store.prizes
        .filter(p => p.campaign_id === campaign.id)
        .sort((a, b) => Number(a.discount_percentage) - Number(b.discount_percentage))
        .map(p => ({
          id: p.id,
          discountPercentage: Number(p.discount_percentage),
          probability: Number(p.probability),
          maxWinners: p.max_winners,
          currentWinners: Number(p.current_winners || 0),
          isEnabled: Boolean(p.is_enabled),
        })),
    }));
}

export function saveCampaignFile(data, adminId, campaignId = null) {
  const store = readStore();
  const nowIso = new Date().toISOString();

  if (data.isActive) {
    for (const c of store.campaigns) {
      if (c.is_active && (!campaignId || c.id !== campaignId)) {
        c.is_active = false;
        c.updated_at = nowIso;
      }
    }
  }

  let id = campaignId;
  if (campaignId) {
    const existing = store.campaigns.find(c => c.id === campaignId);
    if (!existing) throw Object.assign(new Error('Campaign not found.'), { statusCode: 404 });

    const awardedPrizes = store.prizes.filter(p => p.campaign_id === campaignId && Number(p.current_winners) > 0);
    for (const awarded of awardedPrizes) {
      const replacement = data.prizes.find(prize => Number(prize.discountPercentage) === Number(awarded.discount_percentage));
      if (!replacement) {
        throw Object.assign(new Error(`Keep the ${awarded.discount_percentage}% prize because it already has winners.`), { statusCode: 400 });
      }
      if (replacement.maxWinners !== '' && replacement.maxWinners != null && Number(replacement.maxWinners) < Number(awarded.current_winners)) {
        throw Object.assign(new Error(`The winner cap for ${awarded.discount_percentage}% cannot be lower than its current winner count.`), { statusCode: 400 });
      }
    }

    existing.name = data.name;
    existing.start_at = data.startAt.toISOString();
    existing.end_at = data.endAt.toISOString();
    existing.is_active = data.isActive;
    existing.whatsapp_number = data.whatsapp;
    existing.min_quantity = data.minQuantity;
    existing.min_order_paise = data.minOrderPaise;
    existing.max_discount_paise = data.maxDiscountPaise;
    existing.coupon_validity_days = data.couponValidityDays;
    existing.allow_stacking = data.allowStacking;
    existing.updated_at = nowIso;

    store.societies = store.societies.filter(s => s.campaign_id !== campaignId);
    store.prizes = store.prizes.filter(p => !(p.campaign_id === campaignId && Number(p.current_winners) === 0));
  } else {
    id = crypto.randomUUID();
    store.campaigns.push({
      id,
      name: data.name,
      start_at: data.startAt.toISOString(),
      end_at: data.endAt.toISOString(),
      is_active: data.isActive,
      whatsapp_number: data.whatsapp,
      min_quantity: data.minQuantity,
      min_order_paise: data.minOrderPaise,
      max_discount_paise: data.maxDiscountPaise,
      coupon_validity_days: data.couponValidityDays,
      allow_stacking: data.allowStacking,
      created_at: nowIso,
      updated_at: nowIso,
    });
  }

  for (const society of data.societies) {
    store.societies.push({ id: crypto.randomUUID(), campaign_id: id, name: society });
  }

  for (const prize of data.prizes) {
    const discountPct = Number(prize.discountPercentage);
    const maxWinners = prize.maxWinners === '' || prize.maxWinners == null ? null : Number(prize.maxWinners);
    const existingPrize = store.prizes.find(p => p.campaign_id === id && Number(p.discount_percentage) === discountPct);
    if (existingPrize) {
      existingPrize.probability = Number(prize.probability);
      existingPrize.max_winners = maxWinners;
      existingPrize.is_enabled = prize.isEnabled !== false;
    } else {
      store.prizes.push({
        id: crypto.randomUUID(),
        campaign_id: id,
        discount_percentage: discountPct,
        probability: Number(prize.probability),
        max_winners: maxWinners,
        current_winners: 0,
        is_enabled: prize.isEnabled !== false,
      });
    }
  }

  store.auditLogs.push({
    id: crypto.randomUUID(),
    campaign_id: id,
    admin_id: adminId,
    action: campaignId ? 'UPDATED' : 'CREATED',
    details: { name: data.name },
    created_at: nowIso,
  });

  writeStore(store);
  return { id };
}

export function deleteCampaignFile(campaignId) {
  const store = readStore();
  if (!store.campaigns.some(c => c.id === campaignId)) {
    throw Object.assign(new Error('Campaign not found.'), { statusCode: 404 });
  }
  if (store.entries.some(e => e.campaign_id === campaignId)) {
    throw Object.assign(new Error('This campaign has customer spins and cannot be deleted. Deactivate it to preserve its history.'), { statusCode: 409 });
  }
  store.campaigns = store.campaigns.filter(c => c.id !== campaignId);
  store.societies = store.societies.filter(s => s.campaign_id !== campaignId);
  store.prizes = store.prizes.filter(p => p.campaign_id !== campaignId);
  store.auditLogs = store.auditLogs.filter(a => a.campaign_id !== campaignId);
  delete store.metrics[campaignId];
  writeStore(store);
  return { id: campaignId };
}

export function getCampaignParticipantsFile(campaignId, search = '', society = null, discount = null) {
  const store = readStore();
  const term = String(search || '').trim().toLowerCase();
  const discountNum = discount !== null && discount !== '' ? Number(discount) : null;

  return store.entries
    .filter(entry => entry.campaign_id === campaignId)
    .map(entry => {
      const prize = store.prizes.find(p => p.id === entry.prize_id);
      const coupon = store.coupons.find(c => c.entry_id === entry.id);
      return { entry, prize, coupon };
    })
    .filter(({ entry, prize, coupon }) => {
      if (!prize || !coupon) return false;
      if (term && !entry.mobile.toLowerCase().includes(term) && !entry.coupon_code.toLowerCase().includes(term)) return false;
      if (society && entry.society !== society) return false;
      if (discountNum !== null && Number.isFinite(discountNum) && Number(prize.discount_percentage) !== discountNum) return false;
      return true;
    })
    .sort((a, b) => new Date(b.entry.spun_at).getTime() - new Date(a.entry.spun_at).getTime())
    .slice(0, 1000)
    .map(({ entry, prize, coupon }) => {
      const claims = store.enquiries
        .filter(q => q.coupon_id === coupon.id)
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        .map(q => ({
          id: q.id,
          name: q.customer_name,
          flatNumber: q.flat_number,
          status: q.status,
          products: q.selected_products,
          quantity: Array.isArray(q.selected_products)
            ? q.selected_products.reduce((sum, item) => sum + Number(item.quantity || 0), 0)
            : 0,
          fulfilment: q.fulfilment,
          address: q.delivery_address,
          notes: q.notes,
          subtotalPaise: q.subtotal_paise,
          discountPaise: q.discount_paise,
          finalPaise: q.final_paise,
          createdAt: q.created_at,
          whatsappRedirectedAt: q.whatsapp_redirected_at,
        }));
      return {
        id: entry.id,
        mobile: entry.mobile,
        society: entry.society,
        spun_at: entry.spun_at,
        coupon_code: entry.coupon_code,
        discount_percentage: Number(prize.discount_percentage),
        claim_status: coupon.claim_status,
        redemption_status: effectiveRedemptionStatus(coupon),
        expires_at: coupon.expires_at,
        claims,
      };
    });
}

export function getCampaignAnalyticsFile(campaignId) {
  const store = readStore();
  const entries = store.entries.filter(e => e.campaign_id === campaignId);
  const entryIds = new Set(entries.map(e => e.id));
  const coupons = store.coupons.filter(c => entryIds.has(c.entry_id));
  const enquiries = store.enquiries.filter(q => q.campaign_id === campaignId);
  const nowMs = Date.now();

  const societyCounts = new Map();
  for (const e of entries) {
    societyCounts.set(e.society, (societyCounts.get(e.society) || 0) + 1);
  }
  const societies = [...societyCounts.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([society, count]) => ({ society, count }));

  const prizes = store.prizes
    .filter(p => p.campaign_id === campaignId)
    .sort((a, b) => Number(a.discount_percentage) - Number(b.discount_percentage))
    .map(p => ({
      discount_percentage: Number(p.discount_percentage),
      count: entries.filter(e => e.prize_id === p.id).length,
    }));

  const rawMetrics = store.metrics[campaignId] || {};
  const metrics = Object.fromEntries(
    Object.entries(rawMetrics).map(([k, v]) => [k.toLowerCase(), Number(v)])
  );

  return {
    spins: String(entries.length),
    enquiries: String(enquiries.length),
    verified_claims: String(coupons.filter(c => c.claim_status === 'VERIFIED').length),
    redeemed: String(coupons.filter(c => c.redemption_status === 'REDEEMED').length),
    expired: String(coupons.filter(c => c.redemption_status === 'AVAILABLE' && new Date(c.expires_at).getTime() < nowMs).length),
    metrics,
    societies,
    prizes,
  };
}

export function updateCampaignClaimFile(campaignId, claimId, action, adminId, orderReference = '') {
  const store = readStore();
  const enquiry = store.enquiries.find(q => q.id === claimId && q.campaign_id === campaignId);
  const coupon = enquiry ? store.coupons.find(c => c.id === enquiry.coupon_id) : null;
  if (!enquiry || !coupon) throw Object.assign(new Error('Claim not found.'), { statusCode: 404 });

  const claimView = {
    id: enquiry.id,
    coupon_id: enquiry.coupon_id,
    discount_paise: enquiry.discount_paise,
    enquiry_status: enquiry.status,
    claim_status: coupon.claim_status,
    redemption_status: coupon.redemption_status,
    expires_at: coupon.expires_at,
  };

  if (action === 'verify') {
    assertCampaignClaimCanVerify(claimView);
    if (enquiry.status !== 'PENDING_CONFIRMATION' || coupon.claim_status !== 'PENDING_CONFIRMATION' || coupon.redemption_status !== 'AVAILABLE' || new Date(coupon.expires_at) < new Date()) {
      throw Object.assign(new Error('Claim is no longer pending verification.'), { statusCode: 409 });
    }
    enquiry.status = 'VERIFIED';
    coupon.claim_status = 'VERIFIED';
  } else if (action === 'redeem') {
    assertCampaignClaimCanRedeem(claimView);
    const reference = String(orderReference || '').trim().slice(0, 80);
    if (!reference) throw Object.assign(new Error('Enter the confirmed order reference.'), { statusCode: 400 });
    if (coupon.redemption_status !== 'AVAILABLE' || coupon.claim_status !== 'VERIFIED' || coupon.redeemed_at != null || new Date(coupon.expires_at) < new Date()) {
      throw Object.assign(new Error('Coupon was already redeemed or has expired.'), { statusCode: 409 });
    }
    coupon.redemption_status = 'REDEEMED';
    coupon.redeemed_at = new Date().toISOString();
    coupon.order_reference = reference;
    coupon.redeemed_discount_paise = enquiry.discount_paise;
  } else {
    throw Object.assign(new Error('Invalid action.'), { statusCode: 400 });
  }

  store.auditLogs.push({
    id: crypto.randomUUID(),
    campaign_id: campaignId,
    admin_id: adminId,
    action: action.toUpperCase(),
    details: {
      claimId,
      orderReference: orderReference || null,
      discountPaise: action === 'redeem' ? enquiry.discount_paise : null,
    },
    created_at: new Date().toISOString(),
  });
  writeStore(store);
  return { success: true };
}
