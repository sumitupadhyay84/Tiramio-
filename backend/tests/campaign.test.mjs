import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { assertCampaignClaimCanRedeem, assertCampaignClaimCanVerify, assertCampaignCouponAvailable, chooseWeightedPrize, normalizeCampaignFlatNumber, normalizeIndianMobile, validatePrizeConfiguration } from '../../src/lib/campaignRules.mjs';

const {
  adminListCampaigns,
  createCampaignEnquiry,
  deleteCampaign,
  getActiveCampaign,
  getCampaignAnalytics,
  getCampaignParticipants,
  saveCampaign,
  spinCampaign,
  updateCampaignClaim,
  validateCampaignInput,
} = await import('../../src/lib/campaigns.js');

test('normalizes accepted Indian mobile formats', () => {
  const cases = [
    ['9876543210', '+919876543210'],
    ['+919876543210', '+919876543210'],
    ['919876543210', '+919876543210'],
    ['+91 98765 43210', '+919876543210'],
    ['98765-43210', '+919876543210'],
    ['  9876543210  ', '+919876543210'],
    ['+91-98765-43210', '+919876543210'],
  ];
  for (const [input, expected] of cases) assert.equal(normalizeIndianMobile(input), expected, input);
});

test('rejects invalid, landline, and non-Indian mobile formats', () => {
  const invalid = ['', '12345', '987654321', '98765432101', '09876543210', 'abc987654321', '98765@43210', '01123456789', '+14155552671', '+91+919876543210', '00919876543210', '+91 09876543210', '91', '++919876543210'];
  for (const input of invalid) assert.equal(normalizeIndianMobile(input), null, input);
});

test('flat number is trimmed and rejects missing, oversized, or control characters', () => {
  assert.equal(normalizeCampaignFlatNumber(' A-1204 '), 'A-1204');
  assert.equal(normalizeCampaignFlatNumber('1204'), '1204');
  for (const input of ['', '   ', 'A'.repeat(31), 'A\n1204', null, 1204]) assert.equal(normalizeCampaignFlatNumber(input), null);
});

test('weighted draw respects configured proportions and disabled prizes', () => {
  const prizes = [
    { discount_percentage: 5, probability: 40, current_winners: 0, max_winners: null },
    { discount_percentage: 10, probability: 30, current_winners: 0, max_winners: null },
    { discount_percentage: 15, probability: 20, current_winners: 0, max_winners: null },
    { discount_percentage: 20, probability: 8, current_winners: 0, max_winners: null },
    { discount_percentage: 50, probability: 2, current_winners: 0, max_winners: null },
    { discount_percentage: 99, probability: 100, current_winners: 0, max_winners: null, is_enabled: false },
  ];
  const counts = new Map(prizes.map(prize => [prize.discount_percentage, 0]));
  let seed = 104729;
  for (let i = 0; i < 50_000; i += 1) {
    seed = (seed * 48271) % 2147483647;
    const prize = chooseWeightedPrize(prizes, () => seed / 2147483647);
    counts.set(prize.discount_percentage, counts.get(prize.discount_percentage) + 1);
  }
  for (const prize of prizes.filter(item => item.is_enabled !== false)) {
    const observed = counts.get(prize.discount_percentage) / 50_000 * 100;
    assert.ok(Math.abs(observed - Number(prize.probability)) < 1.2, `${prize.discount_percentage}% observed ${observed}%`);
  }
  assert.equal(counts.get(99), 0);
});

test('capped prize is excluded and remaining weights are redistributed proportionally', () => {
  const eligible = [
    { discount_percentage: 5, probability: 40, current_winners: 3, max_winners: 3 },
    { discount_percentage: 10, probability: 30, current_winners: 0, max_winners: null },
    { discount_percentage: 15, probability: 20, current_winners: 0, max_winners: null },
    { discount_percentage: 20, probability: 10, current_winners: 0, max_winners: null },
  ];
  assert.equal(chooseWeightedPrize(eligible, () => 0).discount_percentage, 10);
  assert.equal(chooseWeightedPrize(eligible, () => 0.99).discount_percentage, 20);
  assert.equal(chooseWeightedPrize(eligible, () => 0.49).discount_percentage, 10);
  assert.equal(chooseWeightedPrize(eligible, () => 0.5).discount_percentage, 15);
  assert.equal(chooseWeightedPrize(eligible, () => 0.84).discount_percentage, 20);
});

test('prize settings require 100% enabled probability and valid caps', () => {
  const defaults = [5,10,15,20,50].map((discountPercentage, index) => ({ discountPercentage, probability: [40,30,20,8,2][index], maxWinners: index === 4 ? 5 : null, isEnabled: true }));
  assert.equal(validatePrizeConfiguration(defaults), defaults);
  assert.throws(() => validatePrizeConfiguration(defaults.map((prize, index) => index === 0 ? { ...prize, probability: 39 } : prize)), /total 100%/);
  assert.throws(() => validatePrizeConfiguration(defaults.map((prize, index) => index === 0 ? { ...prize, maxWinners: -1 } : prize)), /percentages, probabilities, and caps/);
  assert.throws(() => validatePrizeConfiguration(defaults.map(prize => ({ ...prize, isEnabled: false }))), /total 100%/);
});

test('zero-weight remaining prizes keep a capped campaign drawable', () => {
  const prizes = [
    { discount_percentage: 50, probability: 100, current_winners: 1, max_winners: 1 },
    { discount_percentage: 10, probability: 0, current_winners: 0, max_winners: null },
    { discount_percentage: 5, probability: 0, current_winners: 0, max_winners: null },
  ];
  assert.equal(chooseWeightedPrize(prizes, () => 0.75).discount_percentage, 5);
});

test('coupon lifecycle accepts only available, unexpired coupons', () => {
  const now = Date.parse('2026-12-03T12:00:00.000Z');
  assert.doesNotThrow(() => assertCampaignCouponAvailable({ redemption_status: 'AVAILABLE', expires_at: '2026-12-04T12:00:00.000Z' }, now));
  assert.throws(() => assertCampaignCouponAvailable({ redemption_status: 'EXPIRED', expires_at: '2026-12-04T12:00:00.000Z' }, now), { statusCode: 409 });
  assert.throws(() => assertCampaignCouponAvailable({ redemption_status: 'REDEEMED', expires_at: '2026-12-04T12:00:00.000Z' }, now), /already been redeemed/);
  assert.throws(() => assertCampaignCouponAvailable({ redemption_status: 'AVAILABLE', expires_at: '2026-12-02T12:00:00.000Z' }, now), { statusCode: 409 });
  assert.throws(() => assertCampaignCouponAvailable({ redemption_status: 'AVAILABLE', expires_at: 'invalid' }, now), { statusCode: 409 });
});

test('coupon claims must be pending to verify and verified to redeem', () => {
  const now = Date.parse('2026-12-03T12:00:00.000Z');
  const pending = { redemption_status: 'AVAILABLE', expires_at: '2026-12-04T12:00:00.000Z', claim_status: 'PENDING_CONFIRMATION', enquiry_status: 'PENDING_CONFIRMATION' };
  assert.doesNotThrow(() => assertCampaignClaimCanVerify(pending, now));
  assert.throws(() => assertCampaignClaimCanVerify({ ...pending, claim_status: 'REJECTED' }, now), { statusCode: 409 });
  assert.throws(() => assertCampaignClaimCanVerify({ ...pending, enquiry_status: 'VERIFIED' }, now), { statusCode: 409 });
  const verified = { ...pending, claim_status: 'VERIFIED', enquiry_status: 'VERIFIED' };
  assert.doesNotThrow(() => assertCampaignClaimCanRedeem(verified, now));
  assert.throws(() => assertCampaignClaimCanRedeem(pending, now), /Verify the WhatsApp claim/);
  assert.throws(() => assertCampaignClaimCanRedeem({ ...verified, redemption_status: 'REDEEMED' }, now), /already been redeemed/);
});

test('campaign settings validate monetary values, flags, phone, societies, and prize object shape', () => {
  const valid = {
    name: 'Society Spin & Win', startAt: '2026-12-03T12:00:00.000Z', endAt: '2026-12-18T12:00:00.000Z',
    whatsappNumber: '+91 84331-98122', societies: ['Sanctuary'], minQuantity: 3, minOrderValue: 1299,
    maxDiscount: 1100, couponValidityDays: 15, prizes: [
      { discountPercentage: 5, probability: 50, maxWinners: '', isEnabled: true },
      { discountPercentage: 10, probability: 50, maxWinners: 4, isEnabled: true },
    ],
  };
  assert.equal(validateCampaignInput(valid).whatsapp, '918433198122');
  assert.equal(validateCampaignInput(valid).isActive, false);
  for (const invalid of [null, [], { ...valid, startAt: null }, { ...valid, endAt: '' }, { ...valid, minOrderValue: 'not-money' }, { ...valid, minOrderValue: ' ' }, { ...valid, minQuantity: true }, { ...valid, maxDiscount: Infinity }, { ...valid, isActive: 'false' }, { ...valid, allowStacking: 'true' }, { ...valid, whatsappNumber: 'call 918433198122' }, { ...valid, whatsappNumber: '++918433198122' }, { ...valid, societies: [{ name: 'Sanctuary' }] }, { ...valid, prizes: [null, valid.prizes[1]] }, { ...valid, prizes: [{ ...valid.prizes[0], probability: ' ' }, valid.prizes[1]] }, { ...valid, prizes: [{ ...valid.prizes[0], isEnabled: 'false' }, valid.prizes[1]] }, { ...valid, prizes: [{ ...valid.prizes[0], maxWinners: 2_147_483_648 }, valid.prizes[1]] }]) {
    assert.throws(() => validateCampaignInput(invalid), { statusCode: 400 });
  }
});

test('local JSON campaign store saves, activates, spins, claims, redeems, and deletes draft campaigns without PostgreSQL', async () => {
  const originalCwd = process.cwd();
  const originalDbUrl = process.env.DATABASE_URL;
  const originalPgUrl = process.env.POSTGRES_URL;
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'dearmisu-campaigns-test-'));
  delete process.env.DATABASE_URL;
  delete process.env.POSTGRES_URL;
  process.chdir(tempRoot);

  try {
    const now = Date.now();
    const startAt = new Date(now - 60_000).toISOString();
    const endAt = new Date(now + 15 * 86_400_000).toISOString();

    const draft = await saveCampaign({
      name: 'Draft Campaign',
      startAt,
      endAt,
      isActive: false,
      whatsappNumber: '918433198122',
      societies: ['Sanctuary'],
      minQuantity: 3,
      minOrderValue: 1299,
      maxDiscount: 1100,
      couponValidityDays: 15,
      allowStacking: false,
      prizes: [
        { discountPercentage: 5, probability: 50, maxWinners: '', isEnabled: true },
        { discountPercentage: 10, probability: 50, maxWinners: 5, isEnabled: true },
      ],
    }, 'admin');
    assert.ok(draft.id);
    assert.equal(await getActiveCampaign(), null);

    await deleteCampaign(draft.id);
    assert.equal((await adminListCampaigns()).length, 0);

    const active = await saveCampaign({
      name: 'Dear Misu – Society Special Spin & Win',
      startAt,
      endAt,
      isActive: true,
      whatsappNumber: '918433198122',
      societies: ['Sanctuary', 'Tropical Garden', 'Terrace Home'],
      minQuantity: 3,
      minOrderValue: 1299,
      maxDiscount: 1100,
      couponValidityDays: 15,
      allowStacking: false,
      prizes: [
        { discountPercentage: 5, probability: 40, maxWinners: '', isEnabled: true },
        { discountPercentage: 10, probability: 30, maxWinners: '', isEnabled: true },
        { discountPercentage: 15, probability: 20, maxWinners: '', isEnabled: true },
        { discountPercentage: 20, probability: 8, maxWinners: '', isEnabled: true },
        { discountPercentage: 50, probability: 2, maxWinners: 5, isEnabled: true },
      ],
    }, 'admin');

    const listed = await adminListCampaigns();
    assert.equal(listed.length, 1);
    assert.equal(listed[0].is_active, true);
    assert.equal(listed[0].prizes.length, 5);

    const live = await getActiveCampaign();
    assert.equal(live.id, active.id);

    const spun = await spinCampaign({ campaignId: active.id, mobileInput: '9876543210', society: 'Sanctuary' });
    assert.equal(spun.alreadyPlayed, false);
    assert.ok(spun.entry.couponCode.startsWith('MISU-'));

    const enquiry = await createCampaignEnquiry({
      campaignId: active.id,
      body: {
        mobile: '9876543210',
        flatNumber: 'A-402',
        customerName: 'Aarav Patel',
        fulfilment: 'Pickup',
        society: 'Sanctuary',
        couponCode: spun.entry.couponCode,
        items: [{ productId: 'classic', quantity: 3 }],
      },
    });
    assert.ok(enquiry.enquiryId);

    const participants = await getCampaignParticipants(active.id, '', null, null);
    assert.equal(participants.length, 1);
    assert.equal(participants[0].claims.length, 1);

    await updateCampaignClaim(active.id, enquiry.enquiryId, 'verify', 'admin');
    await updateCampaignClaim(active.id, enquiry.enquiryId, 'redeem', 'admin', 'DEAR-3001');

    const analytics = await getCampaignAnalytics(active.id);
    assert.equal(analytics.spins, '1');
    assert.equal(analytics.verified_claims, '1');
    assert.equal(analytics.redeemed, '1');

    await assert.rejects(() => deleteCampaign(active.id), { statusCode: 409 });
  } finally {
    process.chdir(originalCwd);
    if (originalDbUrl !== undefined) process.env.DATABASE_URL = originalDbUrl;
    if (originalPgUrl !== undefined) process.env.POSTGRES_URL = originalPgUrl;
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
});
