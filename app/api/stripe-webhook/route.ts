import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';
import { notifyOrderToTelegram } from '@/lib/telegram';
import { settleBilledExtras } from '@/app/lib/wholesale-server';

export async function POST(request: NextRequest) {
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET!;
  const squareToken = process.env.SQUARE_ACCESS_TOKEN!;
  const locationId = process.env.SQUARE_LOCATION_ID!;

  const body = await request.text();
  const signature = request.headers.get('stripe-signature')!;

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch (err: any) {
    return NextResponse.json({ error: 'Webhook signature failed' }, { status: 400 });
  }

  if (event.type === 'payment_intent.succeeded') {
    const pi = event.data.object as Stripe.PaymentIntent;

    // Wholesale orders carry their own metadata shape and are fulfilled by
    // /api/wholesale/confirm. Handle them there and return, so this route never
    // builds a retail-shaped Square order out of a trade payment. If the
    // browser never reached the confirm route, this is the backstop that still
    // marks the order paid.
    if (pi.metadata?.order_type === 'wholesale') {
      const wholesaleOrderId = pi.metadata?.wholesale_order_id;
      if (wholesaleOrderId) {
        const supabase = createClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL!,
          process.env.SUPABASE_SERVICE_ROLE_KEY!
        );
        const { data: updated, error } = await supabase
          .from('wholesale_orders')
          .update({ status: 'paid', paid_at: new Date().toISOString() })
          .eq('id', wholesaleOrderId)
          .neq('status', 'paid')
          .select('account_code, extras');
        if (error) console.error('[wholesale] webhook paid-update failed:', error);
        // confirm を通らなかったときも、乗せた器具代などを未請求から消す。
        for (const row of updated ?? []) {
          await settleBilledExtras(supabase, row.account_code, row.extras);
        }
      }
      return NextResponse.json({ received: true });
    }

    const customerName = pi.metadata?.customer_name || '不明';
    const customerEmail = pi.metadata?.customer_email || pi.receipt_email || '';
    const customerPhone = pi.metadata?.customer_phone || '';
    const shippingAddress = pi.metadata?.shipping_address || '';
    const itemsRaw = pi.metadata?.items;
    const items = itemsRaw ? JSON.parse(itemsRaw) : [];
    const amountYen = pi.amount;

    const lineItems = items.length > 0
      ? items.map((item: { name: string; qty: number }) => ({
          name: item.name,
          quantity: String(item.qty || 1),
          base_price_money: { amount: 0, currency: 'JPY' },
          note: 'ECサイト注文',
        }))
      : [{
          name: `EC注文 ¥${amountYen}`,
          quantity: '1',
          base_price_money: { amount: 0, currency: 'JPY' },
        }];

    const orderPayload = {
      idempotency_key: pi.id,
      order: {
        location_id: locationId,
        reference_id: pi.id,
        customer_note: `ECサイト注文\n名前: ${customerName}\nメール: ${customerEmail}\n電話: ${customerPhone}\n住所: ${shippingAddress}`,
        line_items: lineItems,
      },
    };

    const res = await fetch('https://connect.squareup.com/v2/orders', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${squareToken}`,
        'Content-Type': 'application/json',
        'Square-Version': '2024-01-18',
      },
      body: JSON.stringify(orderPayload),
    });

    if (!res.ok) {
      const result = await res.json().catch(() => ({}));
      console.error('Square order error:', result);
      return NextResponse.json({ error: 'Square order failed' }, { status: 500 });
    }
    const result = await res.json();

    console.log('Square order created:', result.order?.id);

    // Save order to Supabase
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );
    const { error: dbError } = await supabase.from('orders').upsert({
      id: pi.id,
      customer_name: customerName,
      customer_email: customerEmail,
      customer_phone: customerPhone,
      shipping_address: shippingAddress,
      items,
      amount: amountYen,
      status: 'paid',
    });
    if (dbError) {
      console.error('Supabase insert error:', dbError);
      return NextResponse.json({ error: 'Database insert failed' }, { status: 500 });
    }

    await notifyOrderToTelegram({
      orderId: pi.id,
      paymentMethod: 'card',
      customerName,
      customerEmail,
      customerPhone,
      shippingAddress,
      items,
      amount: amountYen,
    });
  }

  return NextResponse.json({ received: true });
}
