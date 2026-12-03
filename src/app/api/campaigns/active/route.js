import { NextResponse } from 'next/server';
import { getActiveCampaign, recordCampaignMetric } from '@/lib/campaigns';
import { allowCampaignRequest } from '@/lib/campaignRateLimit';
import { getClientIp } from '@/lib/adminAuth';
export const dynamic = 'force-dynamic';
export async function GET(request) {
  if (!allowCampaignRequest(`campaign-active:${getClientIp(request)}`, { limit: 60, windowMs: 60_000 })) {
    return NextResponse.json({ message: 'Too many requests. Please try again shortly.' }, { status: 429 });
  }
  try {
    const campaign = await getActiveCampaign();
    if (campaign) await recordCampaignMetric(campaign.id, 'VISITS');
    return NextResponse.json({ campaign });
  }
  catch (error) { console.error('GET /api/campaigns/active', error); return NextResponse.json({ message: 'Campaign unavailable.' }, { status: 503 }); }
}
