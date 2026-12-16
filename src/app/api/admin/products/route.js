import { NextResponse } from 'next/server';
import { getAuthenticatedAdmin } from '@/lib/adminAuth';
import { getAdminProductsPg, updateProductStockPg } from '@/lib/pgStore';
import { getAdminProductsFile, updateProductStockFile } from '@/lib/productsStore';
import { hasDatabase } from '@/lib/pgDb';
import stock from '@/lib/productStock.cjs';

export const dynamic = 'force-dynamic';
const noStore = { headers: { 'Cache-Control': 'no-store, max-age=0' } };
const IS_SERVERLESS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);

const { validateStockUpdatePayload } = stock;

export async function GET(request) {
  if (!getAuthenticatedAdmin(request)) return NextResponse.json({ message: 'Unauthorized.' }, { status: 401 });
  if (!hasDatabase() && IS_SERVERLESS) {
    return NextResponse.json({ message: 'Database is not configured.' }, { status: 503 });
  }
  try {
    const products = hasDatabase() ? await getAdminProductsPg() : getAdminProductsFile();
    return NextResponse.json({ products }, noStore);
  } catch (error) {
    console.error('GET admin products error:', error);
    return NextResponse.json({ message: 'Unable to load products.' }, { status: 503 });
  }
}

export async function PATCH(request) {
  const admin = getAuthenticatedAdmin(request);
  if (!admin) return NextResponse.json({ message: 'Unauthorized.' }, { status: 401 });
  if (!hasDatabase() && IS_SERVERLESS) {
    return NextResponse.json({ message: 'Database is not configured.' }, { status: 503 });
  }

  const body = await request.json().catch(() => null);
  const parsed = validateStockUpdatePayload(body);
  if (!parsed.ok) return NextResponse.json({ message: parsed.message }, { status: parsed.statusCode });

  try {
    const result = hasDatabase()
      ? await updateProductStockPg({ ...parsed, actorId: admin.username })
      : updateProductStockFile({ ...parsed, actorId: admin.username });
    return NextResponse.json({ ...result, isInStock: parsed.isInStock });
  } catch (error) {
    console.error('PATCH admin products error:', error);
    return NextResponse.json(
      { message: error.statusCode ? error.message : 'Unable to update product availability.' },
      { status: error.statusCode || 503 }
    );
  }
}
