import crypto from 'node:crypto';
import { getPool, hasDatabase, withTransaction } from './pgDb.js';
import { assertCampaignClaimCanRedeem, assertCampaignClaimCanVerify, assertCampaignCouponAvailable, DEFAULT_PRIZES, chooseWeightedPrize, normalizeCampaignFlatNumber, normalizeIndianMobile, validatePrizeConfiguration } from './campaignRules.mjs';
import {
  adminListCampaignsFile,
  createCampaignEnquiryFile,
  deleteCampaignFile,
  getActiveCampaignFile,
  getCampaignAnalyticsFile,
  getCampaignParticipantsFile,
  getCampaignProductsFile,
  getEntryByCouponFile,
  getEntryFile,
  recordCampaignMetricFile,
  saveCampaignFile,
  spinCampaignFile,
  updateCampaignClaimFile,
} from './campaignsFileStore.js';
export { chooseWeightedPrize, normalizeIndianMobile } from './campaignRules.mjs';

const CAMPAIGN_FALLBACK_PRODUCTS = [
  { id: 'mini', name: 'Dear Misu Mini', price_paise: 11900, imageUrl: '/images/dearmisu-mini-card.webp', shortDescription: 'Your personal pause. Just enough to make the day sweeter.' },
  { id: 'classic', name: 'Dear Misu Classic', price_paise: 17900, imageUrl: '/images/dearmisu-classic-card.webp', shortDescription: 'The just-right box for your favourite dessert moment.' },
  { id: 'share', name: 'Dear Misu Share Box', price_paise: 23900, imageUrl: '/images/dearmisu-share-card.webp', shortDescription: 'More layers, more spoons, more reasons to gather.' },
];

function isFiniteNumberInput(value) {
  return (typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')) && Number.isFinite(Number(value));
}

function publicEntry(row) {
  return row ? {
    mobile: row.mobile,
    society: row.society,
    discountPercentage: Number(row.discount_percentage),
    couponCode: row.coupon_code,
    spunAt: row.spun_at,
    expiresAt: row.expires_at,
    claimStatus: row.claim_status,
    redemptionStatus: row.redemption_status,
  } : null;
}

export async function getActiveCampaign() {
  if (!hasDatabase()) return getActiveCampaignFile();
  const { rows } = await getPool().query(
    `SELECT c.*,
       COALESCE((SELECT json_agg(s.name ORDER BY s.name) FROM campaign_societies s WHERE s.campaign_id=c.id), '[]') AS societies,
       COALESCE((SELECT json_agg(jsonb_build_object('discountPercentage', p.discount_percentage) ORDER BY p.discount_percentage)
         FROM campaign_prizes p WHERE p.campaign_id=c.id AND p.is_enabled AND (p.max_winners IS NULL OR p.current_winners < p.max_winners)), '[]') AS prizes
     FROM campaigns c WHERE c.is_active AND now() BETWEEN c.start_at AND c.end_at
       AND EXISTS (SELECT 1 FROM campaign_prizes eligible WHERE eligible.campaign_id=c.id AND eligible.is_enabled AND (eligible.max_winners IS NULL OR eligible.current_winners < eligible.max_winners))
     ORDER BY c.created_at DESC LIMIT 1`
  );
  if (!rows[0]) return null;
  const row = rows[0];
  return { id: row.id, name: row.name, startAt: row.start_at, endAt: row.end_at, societies: row.societies, prizes: row.prizes, minQuantity: row.min_quantity, minOrderValue: row.min_order_paise / 100, maxDiscount: row.max_discount_paise / 100 };
}

export async function recordCampaignMetric(campaignId, metric, amount = 1) {
  if (!hasDatabase()) return recordCampaignMetricFile(campaignId, metric, amount);
  const allowed = new Set(['VISITS', 'MOBILE_SUBMISSIONS', 'VALID_MOBILE_SUBMISSIONS', 'INVALID_MOBILE_ATTEMPTS', 'CLAIM_BUTTON_CLICKS']);
  if (!allowed.has(metric)) return;
  await getPool().query(
    `INSERT INTO campaign_metrics(campaign_id,metric,metric_count) VALUES($1,$2,$3)
     ON CONFLICT(campaign_id,metric) DO UPDATE SET metric_count=campaign_metrics.metric_count+EXCLUDED.metric_count,updated_at=now()`,
    [campaignId, metric, amount]
  );
}

export async function getEntry(campaignId, mobile) {
  if (!hasDatabase()) return getEntryFile(campaignId, mobile);
  const { rows } = await getPool().query(
    `SELECT e.mobile,e.society,e.coupon_code,e.spun_at,p.discount_percentage,c.expires_at,c.claim_status,
       CASE WHEN c.redemption_status='AVAILABLE' AND c.expires_at < now() THEN 'EXPIRED' ELSE c.redemption_status END AS redemption_status
     FROM campaign_entries e JOIN campaign_prizes p ON p.id=e.prize_id
     JOIN campaign_coupons c ON c.entry_id=e.id WHERE e.campaign_id=$1 AND e.mobile=$2`,
    [campaignId, mobile]
  );
  return publicEntry(rows[0]);
}

export async function getEntryByCoupon(campaignId, couponCode) {
  if (!hasDatabase()) return getEntryByCouponFile(campaignId, couponCode);
  const { rows } = await getPool().query(
    `SELECT e.mobile,e.society,c.code AS coupon_code,e.spun_at,p.discount_percentage,c.expires_at,c.claim_status,
       CASE WHEN c.redemption_status='AVAILABLE' AND c.expires_at < now() THEN 'EXPIRED' ELSE c.redemption_status END AS redemption_status
     FROM campaign_entries e JOIN campaign_prizes p ON p.id=e.prize_id
     JOIN campaign_coupons c ON c.entry_id=e.id
     WHERE e.campaign_id=$1 AND upper(c.code)=$2`,
    [campaignId, String(couponCode || '').trim().toUpperCase()]
  );
  return publicEntry(rows[0]);
}

export async function spinCampaign({ campaignId, mobileInput, society }) {
  if (!hasDatabase()) return spinCampaignFile({ campaignId, mobileInput, society });
  const mobile = normalizeIndianMobile(mobileInput);
  if (!mobile) throw Object.assign(new Error('Enter a valid 10-digit Indian mobile number.'), { statusCode: 400 });
  return withTransaction(async client => {
    const { rows: campaignRows } = await client.query('SELECT * FROM campaigns WHERE id=$1 FOR UPDATE', [campaignId]);
    const campaign = campaignRows[0];
    if (!campaign || !campaign.is_active || new Date(campaign.start_at) > new Date() || new Date(campaign.end_at) < new Date()) {
      throw Object.assign(new Error('This campaign is not active.'), { statusCode: 404 });
    }
    const { rows: societyRows } = await client.query('SELECT name FROM campaign_societies WHERE campaign_id=$1 AND name=$2', [campaignId, society]);
    if (!societyRows.length) throw Object.assign(new Error('Choose a participating society.'), { statusCode: 400 });
    const existing = await client.query(
      `SELECT e.mobile,e.society,e.coupon_code,e.spun_at,p.discount_percentage,c.expires_at,c.claim_status,
         CASE WHEN c.redemption_status='AVAILABLE' AND c.expires_at < now() THEN 'EXPIRED' ELSE c.redemption_status END AS redemption_status
       FROM campaign_entries e JOIN campaign_prizes p ON p.id=e.prize_id JOIN campaign_coupons c ON c.entry_id=e.id
       WHERE e.campaign_id=$1 AND e.mobile=$2`, [campaignId, mobile]
    );
    if (existing.rows[0]) return { alreadyPlayed: true };

    const { rows: prizeRows } = await client.query('SELECT * FROM campaign_prizes WHERE campaign_id=$1 AND is_enabled ORDER BY discount_percentage FOR UPDATE', [campaignId]);
    const prize = chooseWeightedPrize(prizeRows);
    if (!prize) throw Object.assign(new Error('This campaign has no prizes available.'), { statusCode: 409 });
    const code = `MISU-${crypto.randomBytes(10).toString('hex').toUpperCase()}`;
    const { rows: entries } = await client.query(
      'INSERT INTO campaign_entries (campaign_id,mobile,society,prize_id,coupon_code) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (campaign_id,mobile) DO NOTHING RETURNING *',
      [campaignId, mobile, society, prize.id, code]
    );
    if (!entries[0]) {
      const raced = await client.query(
        `SELECT e.mobile,e.society,e.coupon_code,e.spun_at,p.discount_percentage,c.expires_at,c.claim_status,
          CASE WHEN c.redemption_status='AVAILABLE' AND c.expires_at < now() THEN 'EXPIRED' ELSE c.redemption_status END AS redemption_status
         FROM campaign_entries e JOIN campaign_prizes p ON p.id=e.prize_id JOIN campaign_coupons c ON c.entry_id=e.id
         WHERE e.campaign_id=$1 AND e.mobile=$2`, [campaignId, mobile]
      );
      return { alreadyPlayed: true };
    }
    await client.query('UPDATE campaign_prizes SET current_winners=current_winners+1 WHERE id=$1', [prize.id]);
    await client.query(
      `INSERT INTO campaign_coupons(entry_id,code,expires_at)
       VALUES ($1,$2,now()+($3::text || ' days')::interval)`,
      [entries[0].id, code, campaign.coupon_validity_days]
    );
    const result = await client.query(
      `SELECT e.mobile,e.society,e.coupon_code,e.spun_at,p.discount_percentage,c.expires_at,c.claim_status,
        CASE WHEN c.redemption_status='AVAILABLE' AND c.expires_at < now() THEN 'EXPIRED' ELSE c.redemption_status END AS redemption_status
       FROM campaign_entries e JOIN campaign_prizes p ON p.id=e.prize_id JOIN campaign_coupons c ON c.entry_id=e.id WHERE e.id=$1`, [entries[0].id]
    );
    return { entry: publicEntry(result.rows[0]), alreadyPlayed: false };
  });
}

export async function getCampaignProducts() {
  if (!hasDatabase()) return getCampaignProductsFile();
  const { rows } = await getPool().query('SELECT slug AS id,name,price_paise,image_url AS "imageUrl",short_description AS "shortDescription" FROM products WHERE active ORDER BY sort_order');
  const products = rows.length ? rows : CAMPAIGN_FALLBACK_PRODUCTS;
  return products.map(row => ({ ...row, price: row.price_paise / 100 }));
}

export async function createCampaignEnquiry({ campaignId, body }) {
  if (!hasDatabase()) return createCampaignEnquiryFile({ campaignId, body });
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw Object.assign(new Error('Check your reward request.'), { statusCode: 400 });
  const mobile = normalizeIndianMobile(body.mobile);
  if (!mobile) throw Object.assign(new Error('Enter a valid Indian mobile number.'), { statusCode: 400 });
  const flatNumber = normalizeCampaignFlatNumber(body.flatNumber);
  if (!flatNumber) throw Object.assign(new Error('Enter a valid flat number (1–30 characters).'), { statusCode: 400 });
  const customerName = typeof body.customerName === 'string' ? body.customerName.trim() : '';
  const fulfilment = body.fulfilment;
  const address = typeof body.address === 'string' ? body.address.trim() : '';
  const notes = body.notes == null ? '' : typeof body.notes === 'string' ? body.notes.trim() : null;
  const couponCode = typeof body.couponCode === 'string' ? body.couponCode.trim().toUpperCase() : '';
  if (customerName.length < 2 || customerName.length > 100 || /[\u0000-\u001f]/.test(customerName)) throw Object.assign(new Error('Enter a valid name between 2 and 100 characters.'), { statusCode: 400 });
  if (fulfilment !== 'Pickup' && fulfilment !== 'Delivery') throw Object.assign(new Error('Choose pickup or delivery.'), { statusCode: 400 });
  if (address.length > 500) throw Object.assign(new Error('Delivery address must be 500 characters or fewer.'), { statusCode: 400 });
  if (fulfilment === 'Delivery' && !address) throw Object.assign(new Error('Enter your delivery address.'), { statusCode: 400 });
  if (notes == null || notes.length > 500) throw Object.assign(new Error('Instructions must be 500 characters or fewer.'), { statusCode: 400 });
  if (!/^MISU-[A-F0-9]{20}$/.test(couponCode)) throw Object.assign(new Error('Enter a valid Misu coupon code.'), { statusCode: 400 });
  if (!Array.isArray(body.items) || !body.items.length || body.items.length > 10) throw Object.assign(new Error('Choose products for your reward.'), { statusCode: 400 });
  return withTransaction(async client => {
    const { rows: camp } = await client.query('SELECT * FROM campaigns WHERE id=$1 AND is_active AND now() BETWEEN start_at AND end_at FOR SHARE', [campaignId]);
    if (!camp[0]) throw Object.assign(new Error('This campaign is not active.'), { statusCode: 404 });
    const { rows: couponRows } = await client.query(
      `SELECT c.*,e.mobile,e.society,e.campaign_id,p.discount_percentage FROM campaign_coupons c
       JOIN campaign_entries e ON e.id=c.entry_id JOIN campaign_prizes p ON p.id=e.prize_id
       WHERE c.code=$1 FOR UPDATE OF c`, [couponCode]
    );
    const coupon = couponRows[0];
    if (!coupon || coupon.campaign_id !== campaignId || coupon.mobile !== mobile) throw Object.assign(new Error('Coupon does not belong to this mobile number.'), { statusCode: 403 });
    assertCampaignCouponAvailable(coupon);
    if (!camp[0].allow_stacking && body.stacking) throw Object.assign(new Error('Coupon stacking is unavailable.'), { statusCode: 400 });
    const selectedSociety = String(body.society || coupon.society);
    const { rows: societyRows } = await client.query('SELECT 1 FROM campaign_societies WHERE campaign_id=$1 AND name=$2', [campaignId, selectedSociety]);
    if (!societyRows.length) throw Object.assign(new Error('Choose a participating society.'), { statusCode: 400 });
    const { rows: existingEnquiry } = await client.query('SELECT id FROM campaign_order_enquiries WHERE coupon_id=$1', [coupon.id]);
    if (existingEnquiry.length) throw Object.assign(new Error('A WhatsApp reward request has already been saved for this coupon.'), { statusCode: 409 });
    if (body.items.some(item => !item || typeof item !== 'object' || !/^[a-z0-9-]{1,80}$/.test(String(item.productId || '')))) throw Object.assign(new Error('Check the selected products.'), { statusCode: 400 });
    const slugs = [...new Set(body.items.map(item => String(item.productId)))];
    if (slugs.length !== body.items.length) throw Object.assign(new Error('Each product can only appear once.'), { statusCode: 400 });
    let { rows: products } = await client.query('SELECT slug,name,price_paise,image_url FROM products WHERE active AND slug=ANY($1::text[]) ORDER BY slug FOR SHARE', [slugs]);
    if (products.length !== slugs.length) {
      const { rows: activeCount } = await client.query('SELECT EXISTS(SELECT 1 FROM products WHERE active) AS has_active_products');
      if (activeCount[0]?.has_active_products) throw Object.assign(new Error('A selected product is unavailable.'), { statusCode: 409 });
      const fallbackBySlug = new Map(CAMPAIGN_FALLBACK_PRODUCTS.map(product => [product.id, { slug: product.id, name: product.name, price_paise: product.price_paise, image_url: product.imageUrl }]));
      products = slugs.map(slug => fallbackBySlug.get(slug)).filter(Boolean);
      if (products.length !== slugs.length) throw Object.assign(new Error('A selected product is unavailable.'), { statusCode: 409 });
    }
    const productMap = new Map(products.map(product => [product.slug, product]));
    const items = body.items.map(item => {
      const quantity = Number(item.quantity);
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 30 || !productMap.has(String(item.productId))) throw Object.assign(new Error('Check product quantities.'), { statusCode: 400 });
      const product = productMap.get(String(item.productId));
      return { productId: product.slug, name: product.name, quantity, unitPricePaise: product.price_paise, imageUrl: product.image_url };
    });
    const quantity = items.reduce((sum, item) => sum + item.quantity, 0);
    const subtotal = items.reduce((sum, item) => sum + item.unitPricePaise * item.quantity, 0);
    if (quantity < camp[0].min_quantity) throw Object.assign(new Error(`Minimum order: ${camp[0].min_quantity} boxes.`), { statusCode: 400 });
    if (!Number.isSafeInteger(subtotal) || subtotal > 2_147_483_647) throw Object.assign(new Error('The selected order total is above the supported limit.'), { statusCode: 400 });
    const discount = Math.min(Math.floor(subtotal * Number(coupon.discount_percentage) / 100), camp[0].max_discount_paise);
    const final = Math.max(0, subtotal - discount);
    const { rows: enquiryRows } = await client.query(
      `INSERT INTO campaign_order_enquiries(campaign_id,coupon_id,customer_name,mobile,society,flat_number,selected_products,fulfilment,delivery_address,notes,subtotal_paise,discount_paise,final_paise)
       VALUES($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10,$11,$12,$13) RETURNING id,created_at`,
      [campaignId, coupon.id, customerName, mobile, selectedSociety, flatNumber, JSON.stringify(items), fulfilment, fulfilment === 'Delivery' ? address : null, notes || null, subtotal, discount, final]
    );
    await client.query("UPDATE campaign_coupons SET claim_status='PENDING_CONFIRMATION' WHERE id=$1 AND redemption_status <> 'REDEEMED'", [coupon.id]);
    const formatRupees = paise => `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
    const itemLines = items.map(item => `${item.name} — ${item.quantity}`).join('\n');
    const message = `Hello Dear Misu!\n\nI want to claim my Society Special Spin & Win reward.\n\nCustomer Name: ${customerName}\nMobile Number: ${mobile}\nSociety: ${selectedSociety}\nFlat Number: ${flatNumber}\nWinning Discount: ${coupon.discount_percentage}%\nCoupon ID: ${coupon.code}\n\nSelected Boxes:\n${itemLines}\n\nTotal Quantity: ${quantity}\nSubtotal: ${formatRupees(subtotal)}\nDiscount: ${formatRupees(discount)}\nEstimated Total: ${formatRupees(final)}\n\nI would love to order my favourite Misu!`;
    const whatsappNumber = String(camp[0].whatsapp_number).replace(/\D/g, '');
    const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
    const updated = await client.query('UPDATE campaign_order_enquiries SET whatsapp_redirected_at=now() WHERE id=$1', [enquiryRows[0].id]);
    return { enquiryId: enquiryRows[0].id, whatsappUrl, amounts: { subtotal: subtotal / 100, discount: discount / 100, total: final / 100 } };
  });
}

export async function adminListCampaigns() {
  if (!hasDatabase()) return adminListCampaignsFile();
  const { rows } = await getPool().query(
    `SELECT c.*, COALESCE((SELECT json_agg(json_build_object('id',s.id,'name',s.name) ORDER BY s.name) FROM campaign_societies s WHERE s.campaign_id=c.id),'[]') societies,
     COALESCE((SELECT json_agg(json_build_object('id',p.id,'discountPercentage',p.discount_percentage,'probability',p.probability,'maxWinners',p.max_winners,'currentWinners',p.current_winners,'isEnabled',p.is_enabled) ORDER BY p.discount_percentage) FROM campaign_prizes p WHERE p.campaign_id=c.id),'[]') prizes
     FROM campaigns c ORDER BY created_at DESC`
  );
  return rows;
}

export function validateCampaignInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw Object.assign(new Error('Check the campaign settings.'), { statusCode: 400 });
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const startAt = typeof input.startAt === 'string' && input.startAt.trim() ? new Date(input.startAt) : new Date(NaN);
  const endAt = typeof input.endAt === 'string' && input.endAt.trim() ? new Date(input.endAt) : new Date(NaN);
  const societies = Array.isArray(input.societies) ? [...new Set(input.societies.map(society => typeof society === 'string' ? society.trim() : '').filter(Boolean))] : [];
  const whatsappInput = typeof input.whatsappNumber === 'string' ? input.whatsappNumber.trim() : '';
  const whatsapp = whatsappInput.replace(/\D/g, '');
  const minQuantity = Number(input.minQuantity ?? 3);
  const minOrderValue = Number(input.minOrderValue ?? 1299);
  const maxDiscount = Number(input.maxDiscount ?? 1100);
  const minOrderPaise = Math.round(minOrderValue * 100);
  const maxDiscountPaise = Math.round(maxDiscount * 100);
  const couponValidityDays = Number(input.couponValidityDays ?? 15);
  const isActive = input.isActive ?? false;
  const allowStacking = input.allowStacking ?? false;
  if (name.length < 3 || name.length > 120 || /[\u0000-\u001f]/.test(name) || !Number.isFinite(+startAt) || !Number.isFinite(+endAt) || endAt <= startAt) throw Object.assign(new Error('Check campaign name and dates.'), { statusCode: 400 });
  if (!/^[+\d()\s-]{10,24}$/.test(whatsappInput) || (whatsappInput.slice(1).includes('+')) || whatsapp.length < 10 || whatsapp.length > 15) throw Object.assign(new Error('Enter a valid WhatsApp number.'), { statusCode: 400 });
  if (!societies.length || societies.length > 30 || societies.some(society => society.length < 2 || society.length > 100 || /[\u0000-\u001f]/.test(society))) throw Object.assign(new Error('Enter between 1 and 30 valid participating societies.'), { statusCode: 400 });
  if (!isFiniteNumberInput(input.minQuantity ?? 3) || !isFiniteNumberInput(input.minOrderValue ?? 1299) || !isFiniteNumberInput(input.maxDiscount ?? 1100) || !isFiniteNumberInput(input.couponValidityDays ?? 15) || !Number.isInteger(minQuantity) || minQuantity < 1 || minQuantity > 30 || !Number.isSafeInteger(minOrderPaise) || minOrderPaise < 0 || minOrderPaise > 2_147_483_647 || !Number.isSafeInteger(maxDiscountPaise) || maxDiscountPaise < 0 || maxDiscountPaise > 2_147_483_647 || !Number.isInteger(couponValidityDays) || couponValidityDays < 1 || couponValidityDays > 365 || typeof isActive !== 'boolean' || typeof allowStacking !== 'boolean') throw Object.assign(new Error('Check campaign order, status, and coupon settings.'), { statusCode: 400 });
  const prizes = input.prizes === undefined ? DEFAULT_PRIZES : input.prizes;
  validatePrizeConfiguration(prizes);
  return { name, startAt, endAt, societies, whatsapp, minQuantity, minOrderPaise, maxDiscountPaise, couponValidityDays, isActive, allowStacking, prizes };
}

export async function saveCampaign(input, adminId, campaignId = null) {
  const data = validateCampaignInput(input);
  if (!hasDatabase()) return saveCampaignFile(data, adminId, campaignId);
  return withTransaction(async client => {
    if (data.isActive) {
      await client.query("SELECT pg_advisory_xact_lock(hashtext('dearmisu-single-active-campaign'))");
      await client.query(
        'UPDATE campaigns SET is_active=false,updated_at=now() WHERE is_active AND ($1::text IS NULL OR id::text <> $1::text)',
        [campaignId]
      );
    }
    let id = campaignId;
    if (campaignId) {
      const { rows: awardedPrizes } = await client.query('SELECT discount_percentage,max_winners,current_winners FROM campaign_prizes WHERE campaign_id=$1 AND current_winners>0 FOR UPDATE', [campaignId]);
      for (const awarded of awardedPrizes) {
        const replacement = data.prizes.find(prize => Number(prize.discountPercentage) === Number(awarded.discount_percentage));
        if (!replacement) throw Object.assign(new Error(`Keep the ${awarded.discount_percentage}% prize because it already has winners.`), { statusCode: 400 });
        if (replacement.maxWinners !== '' && replacement.maxWinners != null && Number(replacement.maxWinners) < Number(awarded.current_winners)) throw Object.assign(new Error(`The winner cap for ${awarded.discount_percentage}% cannot be lower than its current winner count.`), { statusCode: 400 });
      }
      const { rowCount } = await client.query(
        `UPDATE campaigns SET name=$2,start_at=$3,end_at=$4,is_active=$5,whatsapp_number=$6,min_quantity=$7,min_order_paise=$8,max_discount_paise=$9,coupon_validity_days=$10,allow_stacking=$11,updated_at=now() WHERE id=$1`,
        [campaignId, data.name, data.startAt, data.endAt, data.isActive, data.whatsapp, data.minQuantity, data.minOrderPaise, data.maxDiscountPaise, data.couponValidityDays, data.allowStacking]
      );
      if (!rowCount) throw Object.assign(new Error('Campaign not found.'), { statusCode: 404 });
      await client.query('DELETE FROM campaign_societies WHERE campaign_id=$1', [campaignId]);
      await client.query('DELETE FROM campaign_prizes WHERE campaign_id=$1 AND current_winners=0', [campaignId]);
    } else {
      const { rows } = await client.query(
        `INSERT INTO campaigns(name,start_at,end_at,is_active,whatsapp_number,min_quantity,min_order_paise,max_discount_paise,coupon_validity_days,allow_stacking)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
        [data.name, data.startAt, data.endAt, data.isActive, data.whatsapp, data.minQuantity, data.minOrderPaise, data.maxDiscountPaise, data.couponValidityDays, data.allowStacking]
      );
      id = rows[0].id;
    }
    for (const society of data.societies) await client.query('INSERT INTO campaign_societies(campaign_id,name) VALUES($1,$2)', [id, society]);
    for (const prize of data.prizes) {
      await client.query(
        `INSERT INTO campaign_prizes(campaign_id,discount_percentage,probability,max_winners,is_enabled)
         VALUES($1,$2,$3,$4,$5) ON CONFLICT(campaign_id,discount_percentage) DO UPDATE SET probability=EXCLUDED.probability,max_winners=EXCLUDED.max_winners,is_enabled=EXCLUDED.is_enabled`,
        [id, Number(prize.discountPercentage), Number(prize.probability), prize.maxWinners === '' || prize.maxWinners == null ? null : Number(prize.maxWinners), prize.isEnabled !== false]
      );
    }
    await client.query('INSERT INTO campaign_audit_logs(campaign_id,admin_id,action,details) VALUES($1,$2,$3,$4::jsonb)', [id, adminId, campaignId ? 'UPDATED' : 'CREATED', JSON.stringify({ name: data.name })]);
    return { id };
  });
}

export async function deleteCampaign(campaignId) {
  if (!hasDatabase()) return deleteCampaignFile(campaignId);
  return withTransaction(async client => {
    const { rows: campaigns } = await client.query(
      'SELECT id FROM campaigns WHERE id=$1 FOR UPDATE',
      [campaignId]
    );
    if (!campaigns.length) throw Object.assign(new Error('Campaign not found.'), { statusCode: 404 });

    const { rows } = await client.query(
      'SELECT count(*)::int AS spins FROM campaign_entries WHERE campaign_id=$1',
      [campaignId]
    );
    if (Number(rows[0].spins) > 0) {
      throw Object.assign(new Error('This campaign has customer spins and cannot be deleted. Deactivate it to preserve its history.'), { statusCode: 409 });
    }

    await client.query('DELETE FROM campaigns WHERE id=$1', [campaignId]);
    return { id: campaignId };
  });
}

export async function getCampaignParticipants(campaignId, search = '', society = null, discount = null) {
  if (!hasDatabase()) return getCampaignParticipantsFile(campaignId, search, society, discount);
  const { rows } = await getPool().query(
    `SELECT e.id,e.mobile,e.society,e.spun_at,e.coupon_code,p.discount_percentage,c.claim_status,
      CASE WHEN c.redemption_status='AVAILABLE' AND c.expires_at < now() THEN 'EXPIRED' ELSE c.redemption_status END AS redemption_status,c.expires_at,
      COALESCE(json_agg(json_build_object('id',q.id,'name',q.customer_name,'flatNumber',q.flat_number,'status',q.status,'products',q.selected_products,'quantity',COALESCE((SELECT sum((x->>'quantity')::int) FROM jsonb_array_elements(q.selected_products) x),0),'fulfilment',q.fulfilment,'address',q.delivery_address,'notes',q.notes,'subtotalPaise',q.subtotal_paise,'discountPaise',q.discount_paise,'finalPaise',q.final_paise,'createdAt',q.created_at,'whatsappRedirectedAt',q.whatsapp_redirected_at) ORDER BY q.created_at DESC) FILTER(WHERE q.id IS NOT NULL),'[]') claims
     FROM campaign_entries e JOIN campaign_prizes p ON p.id=e.prize_id JOIN campaign_coupons c ON c.entry_id=e.id
     LEFT JOIN campaign_order_enquiries q ON q.coupon_id=c.id
     WHERE e.campaign_id=$1 AND ($2='' OR e.mobile ILIKE '%'||$2||'%' OR e.coupon_code ILIKE '%'||$2||'%')
       AND ($3::text IS NULL OR e.society=$3) AND ($4::smallint IS NULL OR p.discount_percentage=$4::smallint)
     GROUP BY e.id,p.discount_percentage,c.claim_status,c.redemption_status,c.expires_at ORDER BY e.spun_at DESC LIMIT 1000`, [campaignId, search, society, discount]
  );
  return rows;
}

export async function getCampaignAnalytics(campaignId) {
  if (!hasDatabase()) return getCampaignAnalyticsFile(campaignId);
  const { rows } = await getPool().query(
    `SELECT (SELECT count(*) FROM campaign_entries WHERE campaign_id=$1) spins,
      (SELECT count(*) FROM campaign_order_enquiries WHERE campaign_id=$1) enquiries,
      (SELECT count(*) FROM campaign_coupons c JOIN campaign_entries e ON e.id=c.entry_id WHERE e.campaign_id=$1 AND c.claim_status='VERIFIED') verified_claims,
      (SELECT count(*) FROM campaign_coupons c JOIN campaign_entries e ON e.id=c.entry_id WHERE e.campaign_id=$1 AND c.redemption_status='REDEEMED') redeemed,
      (SELECT count(*) FROM campaign_coupons c JOIN campaign_entries e ON e.id=c.entry_id WHERE e.campaign_id=$1 AND c.expires_at < now() AND c.redemption_status='AVAILABLE') expired`, [campaignId]
  );
  const [societies, prizes] = await Promise.all([
    getPool().query('SELECT society,count(*)::int count FROM campaign_entries WHERE campaign_id=$1 GROUP BY society ORDER BY society', [campaignId]),
    getPool().query('SELECT p.discount_percentage,count(e.id)::int count FROM campaign_prizes p LEFT JOIN campaign_entries e ON e.prize_id=p.id WHERE p.campaign_id=$1 GROUP BY p.id ORDER BY p.discount_percentage', [campaignId]),
  ]);
  const metrics = await getPool().query('SELECT metric,metric_count FROM campaign_metrics WHERE campaign_id=$1', [campaignId]);
  return { ...rows[0], metrics: Object.fromEntries(metrics.rows.map(row => [row.metric.toLowerCase(), Number(row.metric_count)])), societies: societies.rows, prizes: prizes.rows };
}

export async function updateCampaignClaim(campaignId, claimId, action, adminId, orderReference = '') {
  if (!hasDatabase()) return updateCampaignClaimFile(campaignId, claimId, action, adminId, orderReference);
  return withTransaction(async client => {
    const { rows } = await client.query(
      `SELECT q.id,q.coupon_id,q.discount_paise,q.status AS enquiry_status,c.claim_status,c.redemption_status,c.expires_at FROM campaign_order_enquiries q JOIN campaign_coupons c ON c.id=q.coupon_id
       WHERE q.id=$1 AND q.campaign_id=$2 FOR UPDATE OF q,c`, [claimId, campaignId]
    );
    const claim = rows[0];
    if (!claim) throw Object.assign(new Error('Claim not found.'), { statusCode: 404 });
    if (action === 'verify') {
      assertCampaignClaimCanVerify(claim);
      const enquiry = await client.query("UPDATE campaign_order_enquiries SET status='VERIFIED' WHERE id=$1 AND status='PENDING_CONFIRMATION'", [claimId]);
      const coupon = await client.query("UPDATE campaign_coupons SET claim_status='VERIFIED' WHERE id=$1 AND claim_status='PENDING_CONFIRMATION' AND redemption_status='AVAILABLE' AND expires_at >= now()", [claim.coupon_id]);
      if (enquiry.rowCount !== 1 || coupon.rowCount !== 1) throw Object.assign(new Error('Claim is no longer pending verification.'), { statusCode: 409 });
    } else if (action === 'redeem') {
      assertCampaignClaimCanRedeem(claim);
      const reference = String(orderReference || '').trim().slice(0, 80);
      if (!reference) throw Object.assign(new Error('Enter the confirmed order reference.'), { statusCode: 400 });
      const redeemed = await client.query(
        `UPDATE campaign_coupons SET redemption_status='REDEEMED',redeemed_at=now(),order_reference=$2,redeemed_discount_paise=$3
         WHERE id=$1 AND redemption_status='AVAILABLE' AND claim_status='VERIFIED' AND redeemed_at IS NULL AND expires_at >= now()`,
        [claim.coupon_id, reference, claim.discount_paise]
      );
      if (redeemed.rowCount !== 1) throw Object.assign(new Error('Coupon was already redeemed or has expired.'), { statusCode: 409 });
    } else throw Object.assign(new Error('Invalid action.'), { statusCode: 400 });
    await client.query('INSERT INTO campaign_audit_logs(campaign_id,admin_id,action,details) VALUES($1,$2,$3,$4::jsonb)', [campaignId, adminId, action.toUpperCase(), JSON.stringify({ claimId, orderReference: orderReference || null, discountPaise: action === 'redeem' ? claim.discount_paise : null })]);
    return { success: true };
  });
}
