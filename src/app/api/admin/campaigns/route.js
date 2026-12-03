import { NextResponse } from 'next/server';
import { getAuthenticatedAdmin } from '@/lib/adminAuth';
import { adminListCampaigns, saveCampaign } from '@/lib/campaigns';
import { hasDatabase } from '@/lib/pgDb';
export const dynamic = 'force-dynamic';
export async function GET(request) {
  if (!getAuthenticatedAdmin(request)) return NextResponse.json({ message: 'Unauthorized.' }, { status: 401 });
  try { return NextResponse.json({ campaigns: await adminListCampaigns() }); }
  catch (error) { console.error('GET admin campaigns', error); return NextResponse.json({ message: hasDatabase() ? 'Unable to load campaigns.' : 'Database is not configured.' }, { status: 503 }); }
}
export async function POST(request) {
  const admin = getAuthenticatedAdmin(request);
  if (!admin) return NextResponse.json({ message: 'Unauthorized.' }, { status: 401 });
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) return NextResponse.json({ message: 'Check the campaign settings.' }, { status: 400 });
    const result = await saveCampaign(body, admin.username);
    return NextResponse.json(result, { status: 201 });
  }
  catch (error) { console.error('POST admin campaigns', error); return NextResponse.json({ message: error.statusCode ? error.message : 'Unable to save campaign.' }, { status: error.statusCode || 503 }); }
}
