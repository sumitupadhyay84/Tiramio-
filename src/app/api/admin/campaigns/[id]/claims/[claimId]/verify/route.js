import { NextResponse } from 'next/server';
import { getAuthenticatedAdmin } from '@/lib/adminAuth';
import { updateCampaignClaim } from '@/lib/campaigns';
export async function POST(request, { params }) {
  const admin = getAuthenticatedAdmin(request);
  if (!admin) return NextResponse.json({ message: 'Unauthorized.' }, { status: 401 });
  const { id, claimId } = await params;
  try { return NextResponse.json(await updateCampaignClaim(id, claimId, 'verify', admin.username)); }
  catch (error) { return NextResponse.json({ message: error.statusCode ? error.message : 'Unable to verify claim.' }, { status: error.statusCode || 503 }); }
}
