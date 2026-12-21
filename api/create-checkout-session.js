// Opens a Stripe Checkout page for Llama Premium.
// The secret key is read from Vercel's settings (STRIPE_SECRET_KEY), never from this file.

const PRICES = {
  monthly: 'price_1UobiIAWlbrT1Rv3eDZb6Tvi', // $12 a month
  yearly: 'price_1UobiIAWlbrT1Rv3S4vYaYaV', // $96 a year
};

const TRIAL_DAYS = 7;

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).send('Use the Subscribe button to start checkout.');
  }

  const origin = `https://${req.headers.host}`;
  const fail = (reason) => {
    console.error('Checkout failed:', reason);
    return res.redirect(303, `${origin}/?checkout=error#pricing`);
  };

  const key = process.env.STRIPE_SECRET_KEY || '';
  // Demo site: only test keys are allowed, so it can never take a real payment.
  if (!/^(sk|rk)_test_/.test(key)) return fail('STRIPE_SECRET_KEY is missing or is not a test key');

  const plan = req.body && req.body.plan === 'yearly' ? 'yearly' : 'monthly';

  const params = new URLSearchParams({
    mode: 'subscription',
    'line_items[0][price]': PRICES[plan],
    'line_items[0][quantity]': '1',
    'managed_payments[enabled]': 'true',
    'subscription_data[trial_period_days]': String(TRIAL_DAYS),
    success_url: `${origin}/success.html`,
    cancel_url: `${origin}/?checkout=canceled#pricing`,
  });

  // Save the marketing channel on the checkout session and the subscription.
  const source = req.body && req.body.utm_source;
  if (source) {
    const channel = String(source).slice(0, 100);
    params.set('metadata[utm_source]', channel);
    params.set('subscription_data[metadata][utm_source]', channel);
  }

  try {
    const response = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    });
    const session = await response.json();
    if (!response.ok || !session.url) {
      return fail(session.error ? session.error.message : `Stripe returned ${response.status}`);
    }
    return res.redirect(303, session.url);
  } catch (err) {
    return fail(err.message);
  }
};
