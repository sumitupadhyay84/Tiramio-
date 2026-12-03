import crypto from 'node:crypto';

export const CAMPAIGN_SOCIETIES = ['Sanctuary', 'Tropical Garden', 'Terrace Home'];
export const DEFAULT_PRIZES = [
  { discountPercentage: 5, probability: 40 },
  { discountPercentage: 10, probability: 30 },
  { discountPercentage: 15, probability: 20 },
  { discountPercentage: 20, probability: 8 },
  { discountPercentage: 50, probability: 2 },
];

function isNumericValue(value) {
  return (typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')) && Number.isFinite(Number(value));
}

export function normalizeIndianMobile(input) {
  if (typeof input !== 'string' || !input.trim()) return null;
  const raw = input.trim();
  if (!/^[+0-9\s-]+$/.test(raw)) return null;
  const compact = raw.replace(/[\s-]/g, '');
  if (/^\+91[6-9]\d{9}$/.test(compact)) return compact;
  if (/^91[6-9]\d{9}$/.test(compact)) return `+${compact}`;
  if (/^[6-9]\d{9}$/.test(compact)) return `+91${compact}`;
  return null;
}

export function normalizeCampaignFlatNumber(input) {
  if (typeof input !== 'string') return null;
  const flatNumber = input.trim();
  if (!flatNumber || flatNumber.length > 30 || /[\u0000-\u001f\u007f]/.test(flatNumber)) return null;
  return flatNumber;
}

export function assertCampaignCouponAvailable(coupon, now = Date.now()) {
  if (coupon?.redemption_status === 'REDEEMED') {
    throw Object.assign(new Error('This coupon has already been redeemed.'), { statusCode: 409 });
  }
  const expiresAt = new Date(coupon?.expires_at).getTime();
  if (coupon?.redemption_status !== 'AVAILABLE' || !Number.isFinite(expiresAt) || expiresAt < now) {
    throw Object.assign(new Error('This coupon is expired or unavailable.'), { statusCode: 409 });
  }
}

export function assertCampaignClaimCanVerify(claim, now = Date.now()) {
  assertCampaignCouponAvailable(claim, now);
  if (claim.claim_status !== 'PENDING_CONFIRMATION' || claim.enquiry_status !== 'PENDING_CONFIRMATION') {
    throw Object.assign(new Error('Only a pending claim can be verified.'), { statusCode: 409 });
  }
}

export function assertCampaignClaimCanRedeem(claim, now = Date.now()) {
  assertCampaignCouponAvailable(claim, now);
  if (claim.claim_status !== 'VERIFIED' || claim.enquiry_status !== 'VERIFIED') {
    throw Object.assign(new Error('Verify the WhatsApp claim before redeeming this coupon.'), { statusCode: 409 });
  }
}

export function chooseWeightedPrize(prizes, random = () => crypto.randomInt(0, 1_000_000) / 1_000_000) {
  const eligible = prizes.filter(prize => prize.is_enabled !== false && (prize.max_winners == null || Number(prize.current_winners) < Number(prize.max_winners)));
  if (!eligible.length) return null;
  const total = eligible.reduce((sum, prize) => sum + Math.max(0, Number(prize.probability) || 0), 0);
  if (total <= 0) return eligible[Math.min(eligible.length - 1, Math.floor(random() * eligible.length))];
  let point = random() * total;
  for (const prize of eligible) {
    const weight = Math.max(0, Number(prize.probability) || 0);
    if (weight === 0) continue;
    point -= weight;
    if (point < 0) return prize;
  }
  return [...eligible].reverse().find(prize => Number(prize.probability) > 0) || null;
}

export function validatePrizeConfiguration(prizes) {
  const percentages = Array.isArray(prizes) ? prizes.map(prize => Number(prize?.discountPercentage)) : [];
  if (!Array.isArray(prizes) || prizes.length < 2 || prizes.some(prize => !prize || typeof prize !== 'object' || Array.isArray(prize) ||
    !isNumericValue(prize.discountPercentage) || !Number.isInteger(Number(prize.discountPercentage)) || Number(prize.discountPercentage) < 1 || Number(prize.discountPercentage) > 100 ||
    !isNumericValue(prize.probability) || Number(prize.probability) < 0 || Number(prize.probability) > 100 ||
    (prize.isEnabled !== undefined && typeof prize.isEnabled !== 'boolean') ||
    (prize.maxWinners != null && prize.maxWinners !== '' && (!isNumericValue(prize.maxWinners) || !Number.isInteger(Number(prize.maxWinners)) || Number(prize.maxWinners) < 0 || Number(prize.maxWinners) > 2_147_483_647)))) {
    throw Object.assign(new Error('Check prize percentages, probabilities, and caps.'), { statusCode: 400 });
  }
  if (new Set(percentages).size !== percentages.length) throw Object.assign(new Error('Each prize discount must be unique.'), { statusCode: 400 });
  const enabled = prizes.filter(prize => prize.isEnabled !== false);
  const total = enabled.reduce((sum, prize) => sum + Number(prize.probability), 0);
  if (Math.abs(total - 100) > 0.001) throw Object.assign(new Error('Enabled prize probabilities must total 100%.'), { statusCode: 400 });
  if (!enabled.some(prize => Number(prize.probability) > 0 && (prize.maxWinners == null || prize.maxWinners === '' || Number(prize.maxWinners) > 0))) {
    throw Object.assign(new Error('At least one enabled prize must be available.'), { statusCode: 400 });
  }
  return prizes;
}
