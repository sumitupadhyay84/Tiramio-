import { NextResponse } from 'next/server';
import { createGiftEnquiry } from '@/lib/giftOrders';
import { allowCampaignRequest } from '@/lib/campaignRateLimit';
import { getClientIp } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

function isSameOriginRequest(request) {
  const origin = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
  if (!origin || !host) return false;
  try {
    return new URL(origin).host.toLowerCase() === host.split(',')[0].trim().toLowerCase();
  } catch {
    return false;
  }
}

export async function POST(request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ message: 'This gift request could not be verified. Refresh the page and try again.' }, { status: 403 });
  }
  if (!allowCampaignRequest(`gift-create:${getClientIp(request)}`, { limit: 5, windowMs: 60_000 })) {
    return NextResponse.json({ message: 'Too many gift requests. Please wait a minute and try again.' }, { status: 429 });
  }
  const contentLength = Number(request.headers.get('content-length') || 0);
  if (contentLength > 12_000) {
    return NextResponse.json({ message: 'The gift request is too large.' }, { status: 413 });
  }
  try {
    const body = await request.json();
    const result = await createGiftEnquiry(body);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if ((error.code === '42P01' && String(error.message || '').includes('gift_enquiries')) || (error.code === '42703' && String(error.message || '').includes('gift_package_id')) || (error.code === '23514' && String(error.constraint || error.message || '').includes('gift_enquiries_emotion_check'))) {
      console.error('POST /api/gifts error: gift_enquiries table is missing or outdated.');
      return NextResponse.json({ message: 'Gift request storage is not initialized. Apply database/gift-enquiries.sql, then try again.' }, { status: 503 });
    }
    const status = error.statusCode || (error instanceof SyntaxError ? 400 : 500);
    if (status >= 500) console.error('POST /api/gifts error:', error);
    return NextResponse.json({ message: status === 500 ? 'Unable to prepare your gift request right now.' : error.message }, { status });
  }
}