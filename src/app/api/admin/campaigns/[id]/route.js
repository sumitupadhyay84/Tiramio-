import { NextResponse } from 'next/server';
import { getAuthenticatedAdmin } from '@/lib/adminAuth';
import { deleteCampaign, saveCampaign } from '@/lib/campaigns';
export const dynamic = 'force-dynamic';
export async function PUT(request, { params }) {
  const admin = getAuthenticatedAdmin(request);
  if (!admin) return NextResponse.json({ message: 'Unauthorized.' }, { status: 401 });
  const { id } = await params;
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) return NextResponse.json({ message: 'Check the campaign settings.' }, { status: 400 });
    return NextResponse.json(await saveCampaign(body, admin.username, id));
  }
  catch (error) { console.error('PUT admin campaign', error); return NextResponse.json({ message: error.statusCode ? error.message : 'Unable to update campaign.' }, { status: error.statusCode || 503 }); }
}

export async function DELETE(request, { params }) {
  const admin = getAuthenticatedAdmin(request);
  if (!admin) return NextResponse.json({ message: 'Unauthorized.' }, { status: 401 });
  const { id } = await params;
  try {
    await deleteCampaign(id);
    return NextResponse.json({ message: 'Campaign deleted.' });
  } catch (error) {
    console.error('DELETE admin campaign', error);
    return NextResponse.json(
      { message: error.statusCode ? error.message : 'Unable to delete campaign.' },
      { status: error.statusCode || 503 }
    );
  }
}
