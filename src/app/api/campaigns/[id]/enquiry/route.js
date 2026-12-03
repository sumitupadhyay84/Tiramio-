import { NextResponse } from 'next/server';
import { createCampaignEnquiry } from '@/lib/campaigns';
import { allowCampaignRequest } from '@/lib/campaignRateLimit';
import { getClientIp } from '@/lib/adminAuth';
export const dynamic = 'force-dynamic';
export async function POST(request, { params }) {
  const { id } = await params;
  if (!allowCampaignRequest(`campaign-enquiry:${id}:${getClientIp(request)}`)) return NextResponse.json({ message: 'Too many order requests. Please wait a minute and try again.' }, { status: 429 });
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) return NextResponse.json({ message: 'Check your reward request.' }, { status: 400 });
    return NextResponse.json(await createCampaignEnquiry({ campaignId: id, body }), { status: 201 });
  }
  catch (error) { console.error('POST campaign enquiry', error); return NextResponse.json({ message: error.statusCode ? error.message : 'Unable to save your reward request.' }, { status: error.statusCode || 503 }); }
}
