import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { upvoteReviewHelpful } from '@/lib/reviewsStore';
import { hasDatabase } from '@/lib/pgDb';
import { upvoteReviewHelpfulPg } from '@/lib/pgStore';
import { getClientIp } from '@/lib/adminAuth';
import { allowCampaignRequest } from '@/lib/campaignRateLimit';

export const dynamic = 'force-dynamic';

export async function POST(request, { params }) {
  const { id } = await params;
  const ip = getClientIp(request);
  if (!allowCampaignRequest(`review-helpful:${ip}`)) {
    return NextResponse.json({ helpful: false, message: 'Too many votes. Please wait a minute and try again.' }, { status: 429 });
  }

  // Combine IP + optional client voter cookie/header if sent, hashed server-side
  const body = await request.json().catch(() => ({}));
  const accountOrVoterHint = String(request.headers.get('x-voter-id') || body.voterId || '').trim().slice(0, 64);
  const voterSource = accountOrVoterHint ? `${ip}:${accountOrVoterHint}` : ip;
  const voterHash = crypto.createHash('sha256').update(voterSource).digest('hex');

  try {
    const result = hasDatabase()
      ? await upvoteReviewHelpfulPg(id, voterHash)
      : upvoteReviewHelpful(id, voterHash);
    if (result.notFound) {
      return NextResponse.json({ helpful: false, message: 'Published review not found.' }, { status: 404 });
    }
    if (result.duplicate) {
      return NextResponse.json(
        { helpful: false, duplicate: true, helpfulCount: result.helpfulCount, message: 'You have already marked this review as helpful.' },
        { status: 409 }
      );
    }

    return NextResponse.json({
      helpful: Boolean(result.voted),
      helpfulCount: result.helpfulCount
    });
  } catch (error) {
    console.error('POST /api/reviews/[id]/helpful error:', error);
    return NextResponse.json({ helpful: false, message: 'Failed to record helpful vote.' }, { status: 500 });
  }
}
