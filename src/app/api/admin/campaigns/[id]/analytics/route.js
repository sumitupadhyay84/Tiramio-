import { NextResponse } from 'next/server';
import { getAuthenticatedAdmin } from '@/lib/adminAuth';
import { getCampaignAnalytics } from '@/lib/campaigns';
export const dynamic = 'force-dynamic';
export async function GET(request, { params }) {
  if (!getAuthenticatedAdmin(request)) return NextResponse.json({ message: 'Unauthorized.' }, { status: 401 });
  try { return NextResponse.json(await getCampaignAnalytics((await params).id)); }
  catch (error) { console.error('GET campaign analytics', error); return NextResponse.json({ message: 'Unable to load analytics.' }, { status: 503 }); }
}
