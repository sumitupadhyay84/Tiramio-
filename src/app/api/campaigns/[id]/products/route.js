import { NextResponse } from 'next/server';
import { getCampaignProducts, recordCampaignMetric } from '@/lib/campaigns';
import { allowCampaignRequest } from '@/lib/campaignRateLimit';
import { getClientIp } from '@/lib/adminAuth';
export const dynamic = 'force-dynamic';
export async function GET(request, { params }) {
  try {
    const { id } = await params;
    if (!allowCampaignRequest(`campaign-products:${id}:${getClientIp(request)}`, { limit: 30, windowMs: 60_000 })) {
      return NextResponse.json({ message: 'Too many requests. Please try again shortly.' }, { status: 429 });
    }
    await recordCampaignMetric(id, 'CLAIM_BUTTON_CLICKS');
    return NextResponse.json({ products: await getCampaignProducts() });
  }
  catch (error) { console.error('GET campaign products', error); return NextResponse.json({ message: 'Products unavailable.' }, { status: 503 }); }
}
