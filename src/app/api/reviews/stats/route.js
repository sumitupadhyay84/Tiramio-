import { NextResponse } from 'next/server';
import { getPublicStats } from '@/lib/reviewsStore';
import { hasDatabase } from '@/lib/pgDb';
import { getPublicStatsPg } from '@/lib/pgStore';
import { allowCampaignRequest } from '@/lib/campaignRateLimit';
import { getClientIp } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  if (!allowCampaignRequest(`review-stats:${getClientIp(request)}`, { limit: 60, windowMs: 60_000 })) {
    return NextResponse.json({ message: 'Too many requests. Please try again shortly.' }, { status: 429 });
  }
  try {
    const stats = hasDatabase() ? await getPublicStatsPg() : getPublicStats();
    return NextResponse.json(stats);
  } catch (error) {
    console.error('Error fetching public review stats:', error);
    return NextResponse.json({
      averageRating: 0,
      totalReviews: 0,
      verifiedPurchaseCount: 0,
      distribution: {
        5: { count: 0, percentage: 0 },
        4: { count: 0, percentage: 0 },
        3: { count: 0, percentage: 0 },
        2: { count: 0, percentage: 0 },
        1: { count: 0, percentage: 0 },
      },
      recommendationPercentage: null,
      recommendationResponseCount: 0,
      productAverages: [],
    });
  }
}
