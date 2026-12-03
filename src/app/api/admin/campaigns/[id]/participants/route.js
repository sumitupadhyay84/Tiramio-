import { NextResponse } from 'next/server';
import { getAuthenticatedAdmin } from '@/lib/adminAuth';
import { getCampaignParticipants } from '@/lib/campaigns';
export const dynamic = 'force-dynamic';
export async function GET(request, { params }) {
  if (!getAuthenticatedAdmin(request)) return NextResponse.json({ message: 'Unauthorized.' }, { status: 401 });
  const { id } = await params; const query = new URL(request.url).searchParams;
  const search = (query.get('search') || '').slice(0, 100); const society = query.get('society') || null; const discount = query.get('discount') || null;
  try { return NextResponse.json({ participants: await getCampaignParticipants(id, search, society, discount) }); }
  catch (error) { console.error('GET campaign participants', error); return NextResponse.json({ message: 'Unable to load participants.' }, { status: 503 }); }
}
