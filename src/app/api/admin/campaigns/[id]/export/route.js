import { NextResponse } from 'next/server';
import { getAuthenticatedAdmin } from '@/lib/adminAuth';
import { getCampaignParticipants } from '@/lib/campaigns';
export const dynamic = 'force-dynamic';
export async function GET(request, { params }) {
  if (!getAuthenticatedAdmin(request)) return NextResponse.json({ message: 'Unauthorized.' }, { status: 401 });
  try {
    const rows = await getCampaignParticipants((await params).id, '');
    const csv = [['mobile','customer_name','society','discount_percentage','coupon_code','spun_at','claim_status','redemption_status','claims'], ...rows.map(row => [row.mobile,row.claims?.[0]?.name || '',row.society,row.discount_percentage,row.coupon_code,row.spun_at,row.claim_status,row.redemption_status,JSON.stringify(row.claims)])]
      .map(line => line.map(value => { const text = String(value ?? ''); const safe = /^[=+\-@]/.test(text) ? `'${text}` : text; return `"${safe.replaceAll('"','""')}"`; }).join(',')).join('\r\n');
    return new NextResponse(csv, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="society-campaign.csv"' } });
  } catch (error) { console.error('GET campaign export', error); return NextResponse.json({ message: 'Unable to export participants.' }, { status: 503 }); }
}
