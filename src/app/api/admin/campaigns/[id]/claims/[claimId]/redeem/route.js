import { NextResponse } from 'next/server';
import { getAuthenticatedAdmin } from '@/lib/adminAuth';
import { updateCampaignClaim } from '@/lib/campaigns';
export async function POST(request, { params }) {
  const admin = getAuthenticatedAdmin(request);
  if (!admin) return NextResponse.json({ message: 'Unauthorized.' }, { status: 401 });
  const { id, claimId } = await params;
  const payload = await request.json().catch(() => ({}));
  const body = payload && typeof payload === 'object' && !Array.isArray(payload) ? payload : {};
  try { return NextResponse.json(await updateCampaignClaim(id, claimId, 'redeem', admin.username, body.orderReference)); }
  catch (error) { return NextResponse.json({ message: error.statusCode ? error.message : 'Unable to redeem coupon.' }, { status: error.statusCode || 503 }); }
}
