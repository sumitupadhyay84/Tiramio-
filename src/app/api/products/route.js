import { NextResponse } from 'next/server';
import { hasDatabase } from '@/lib/pgDb';
import { getProductsPg } from '@/lib/pgStore';
import { getPublicProductsFile } from '@/lib/productsStore';
import { allowCampaignRequest } from '@/lib/campaignRateLimit';
import { getClientIp } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';
const noStore = { headers: { 'Cache-Control': 'no-store, max-age=0' } };
const IS_SERVERLESS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);

const FALLBACK_PRODUCTS = [
  {
    id: 'mini',
    name: 'Dear Misu Mini',
    price: 119,
    isInStock: true,
    shortDescription: 'Your personal pause. Just enough to make the day sweeter.',
    badge: 'PERSONAL TREAT · SAVE ₹10',
    imageUrl: '/images/dearmisu-mini-card.webp'
  },
  {
    id: 'classic',
    name: 'Dear Misu Classic',
    price: 179,
    isInStock: true,
    shortDescription: 'The just-right box for your favourite dessert moment.',
    badge: 'MOST LOVED · SAVE ₹11',
    imageUrl: '/images/dearmisu-classic-card.webp'
  },
  {
    id: 'share',
    name: 'Dear Misu Share Box',
    price: 239,
    isInStock: true,
    shortDescription: 'More layers, more spoons, more reasons to gather.',
    badge: 'BEST VALUE · SAVE ₹21',
    imageUrl: '/images/dearmisu-share-card.webp'
  }
];

export async function GET(request) {
  if (!allowCampaignRequest(`products:${getClientIp(request)}`, { limit: 120, windowMs: 60_000 })) {
    return NextResponse.json({ message: 'Too many requests. Please try again shortly.' }, { status: 429 });
  }
  if (hasDatabase()) {
    try {
      const products = await getProductsPg();
      return NextResponse.json({ products }, noStore);
    } catch (error) {
      console.error('GET /api/products DB error:', error);
      return NextResponse.json({ message: 'Unable to load current product availability.' }, { status: 503 });
    }
  }

  return NextResponse.json({ products: IS_SERVERLESS ? FALLBACK_PRODUCTS : getPublicProductsFile() }, noStore);
}

