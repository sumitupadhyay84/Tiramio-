import { NextResponse } from 'next/server';
import { spinCampaign } from '@/lib/campaigns';
import { allowCampaignRequest } from '@/lib/campaignRateLimit';
import { getClientIp } from '@/lib/adminAuth';
export const dynamic = 'force-dynamic';
export async function POST(request, { params }) {
  const { id } = await params;
  if (!allowCampaignRequest(`campaign-spin:${id}:${getClientIp(request)}`)) return NextResponse.json({ message: 'Too many spin attempts. Please wait a minute and try again.' }, { status: 429 });
  const payload = await request.json().catch(() => ({}));
  const body = payload && typeof payload === 'object' && !Array.isArray(payload) ? payload : {};
  try { return NextResponse.json(await spinCampaign({ campaignId: id, mobileInput: body.mobile, society: body.society })); }
  catch (error) { console.error('POST campaign spin', error); return NextResponse.json({ message: error.statusCode ? error.message : 'Unable to start the campaign spin.' }, { status: error.statusCode || 503 }); }
}
