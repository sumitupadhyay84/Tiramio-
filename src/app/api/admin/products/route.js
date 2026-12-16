import { NextResponse } from 'next/server';
import { getAuthenticatedAdmin } from '@/lib/adminAuth';
import { getAdminProductsPg, updateProductStockPg } from '@/lib/pgStore';
import { hasDatabase } from '@/lib/pgDb';
import stock from '@/lib/productStock.cjs';

export const dynamic = 'force-dynamic';
const noStore = { headers: { 'Cache-Control': 'no-store, max-age=0' } };

const { validateStockUpdatePayload } = stock;

export async function GET(request) {
  if (!getAuthenticatedAdmin(request)) return NextResponse.json({ message: 'Unauthorized.' }, { status: 401 });
  if (!hasDatabase()) return NextResponse.json({ message: 'Database is not configured.' }, { status: 503 });
  try {
    return NextResponse.json({ products: await getAdminProductsPg() }, noStore);
  } catch (error) {
    console.error('GET admin products error:', error);
    return NextResponse.json({ message: 'Unable to load products.' }, { status: 503 });
  }
}

export async function PATCH(request) {
  if (!getAuthenticatedAdmin(request)) return NextResponse.json({ message: 'Unauthorized.' }, { status: 401 });
  if (!hasDatabase()) return NextResponse.json({ message: 'Database is not configured.' }, { status: 503 });

  const body = await request.json().catch(() => null);
  const parsed = validateStockUpdatePayload(body);
  if (!parsed.ok) return NextResponse.json({ message: parsed.message }, { status: parsed.statusCode });

  try {
    const result = await updateProductStockPg(parsed);
    return NextResponse.json({ ...result, isInStock: parsed.isInStock });
  } catch (error) {
    console.error('PATCH admin products error:', error);
    return NextResponse.json(
      { message: error.statusCode ? error.message : 'Unable to update product availability.' },
      { status: error.statusCode || 503 }
    );
  }
}
