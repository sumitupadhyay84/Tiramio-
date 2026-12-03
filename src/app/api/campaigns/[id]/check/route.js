import { NextResponse } from 'next/server';
import { getEntry, getEntryByCoupon, normalizeIndianMobile, recordCampaignMetric } from '@/lib/campaigns';
import { allowCampaignRequest } from '@/lib/campaignRateLimit';
import { getClientIp } from '@/lib/adminAuth';
export const dynamic = 'force-dynamic';
export async function POST(request, { params }) {
  const { id } = await params;
  try {
    if (!allowCampaignRequest(`campaign-check:${id}:${getClientIp(request)}`)) return NextResponse.json({ message: 'Too many attempts. Please wait a minute and try again.' }, { status: 429 });
    const payload = await request.json().catch(() => ({}));
    const body = payload && typeof payload === 'object' && !Array.isArray(payload) ? payload : {};
    await recordCampaignMetric(id, 'MOBILE_SUBMISSIONS');
    const couponCode = typeof body.couponCode === 'string' ? body.couponCode.trim() : '';
    if (couponCode) {
      const entry = await getEntryByCoupon(id, couponCode);
      if (!entry) return NextResponse.json({ message: 'Coupon code not found for this campaign. Check the code and try again.' }, { status: 404 });
      return NextResponse.json({ mobile: entry.mobile, entry, alreadyPlayed: true });
    }
    const mobile = normalizeIndianMobile(body.mobile);
    if (!mobile) {
      await recordCampaignMetric(id, 'INVALID_MOBILE_ATTEMPTS');
      return NextResponse.json({ message: 'Enter a valid 10-digit Indian mobile number.' }, { status: 400 });
    }
    await recordCampaignMetric(id, 'VALID_MOBILE_SUBMISSIONS');
    const entry = await getEntry(id, mobile);
    return NextResponse.json({ mobile, alreadyPlayed: Boolean(entry) });
  } catch (error) { console.error('POST campaign check', error); return NextResponse.json({ message: 'Unable to check participation.' }, { status: 503 }); }
}
