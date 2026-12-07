import { NextResponse } from 'next/server';
import { createOrder } from '@/lib/ordersStore';
import { hasDatabase } from '@/lib/pgDb';
import { createOrderPg } from '@/lib/pgStore';
import { allowCampaignRequest } from '@/lib/campaignRateLimit';
import { getClientIp } from '@/lib/adminAuth';
import { formatDeliveryAddress, validateApiDeliveryOrder } from '@/lib/deliveryZones.mjs';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  if (!allowCampaignRequest(`order-create:${getClientIp(request)}`, { limit: 10, windowMs: 60_000 })) {
    return NextResponse.json({ message: 'Too many order attempts. Please wait a minute and try again.' }, { status: 429 });
  }
  try {
    const body = await request.json().catch(() => ({}));
    const customerName = String(body.customerName || '').trim();
    const phone = String(body.phone || '').trim();
    const items = Array.isArray(body.items) ? body.items : [];
    const paymentId = body.paymentId == null ? '' : String(body.paymentId).trim();

    if (customerName.length < 2 || customerName.length > 80 || !/^[6-9]\d{9}$/.test(phone) || items.length < 1 || items.length > 20) {
      return NextResponse.json({ message: 'Please check order customer name, phone, and items.' }, { status: 400 });
    }
    if (body.fulfilment !== 'Pickup' && body.fulfilment !== 'Delivery') {
      return NextResponse.json({ message: 'Choose pickup or delivery.' }, { status: 400 });
    }
    if (items.some(item => !item || typeof item.productId !== 'string' || !/^[a-z0-9-]{1,80}$/.test(item.productId) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20)) {
      return NextResponse.json({ message: 'Check the selected products and quantities.' }, { status: 400 });
    }
    if (paymentId && (paymentId.length < 4 || paymentId.length > 100)) {
      return NextResponse.json({ message: 'Enter a valid payment reference.' }, { status: 400 });
    }
    if (body.address != null && String(body.address).length > 500) {
      return NextResponse.json({ message: 'Delivery address must be 500 characters or fewer.' }, { status: 400 });
    }
    if (body.notes != null && String(body.notes).length > 1000) {
      return NextResponse.json({ message: 'Order notes must be 1000 characters or fewer.' }, { status: 400 });
    }
    const deliveryCheck = validateApiDeliveryOrder({
      fulfilment: body.fulfilment,
      deliveryCity: body.deliveryCity,
      pincode: body.pincode,
      address: body.address,
    });
    if (!deliveryCheck.ok) {
      return NextResponse.json({ message: deliveryCheck.message }, { status: 400 });
    }

    const normalizedBody = body.fulfilment === 'Delivery'
      ? {
          ...body,
          address: formatDeliveryAddress({
            address: body.address,
            city: body.deliveryCity,
            pincode: body.pincode,
          }),
        }
      : body;

    const order = hasDatabase() ? await createOrderPg(normalizedBody) : createOrder(normalizedBody);
    return NextResponse.json({
      orderRef: order.order_ref,
      status: order.status,
      total: order.total_paise / 100,
      paymentMethod: order.payment_method,
      createdAt: order.created_at
    }, { status: 201 });
  } catch (error) {
    console.error('POST /api/orders error:', error);
    const status = error.statusCode || 500;
    return NextResponse.json({ message: status === 500 ? 'Unable to create order.' : error.message }, { status });
  }
}
