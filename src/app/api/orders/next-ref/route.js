import { NextResponse } from 'next/server';
import { getNextOrderRef } from '@/lib/ordersStore';
import { hasDatabase } from '@/lib/pgDb';
import { getNextOrderRefPg } from '@/lib/pgStore';
import { allowCampaignRequest } from '@/lib/campaignRateLimit';
import { getClientIp } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  if (!allowCampaignRequest(`order-reference:${getClientIp(request)}`, { limit: 20, windowMs: 60_000 })) {
    return NextResponse.json({ message: 'Too many requests. Please try again shortly.' }, { status: 429 });
  }
  try {
    const orderRef = hasDatabase() ? await getNextOrderRefPg() : getNextOrderRef();
    return NextResponse.json({ orderRef });
  } catch (error) {
    console.error('GET /api/orders/next-ref error:', error);
    return NextResponse.json({ orderRef: getNextOrderRef() });
  }
}
