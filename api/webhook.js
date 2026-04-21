const Stripe = require('stripe');

// This webhook handles subscription lifecycle events from Stripe
// Extend this to write to a database if you add user accounts later
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  const sig = req.headers['stripe-signature'];
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  let event;
  try {
    // req.body must be the raw buffer — Vercel sends it as string by default
    event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
  } catch (err) {
    console.error('Webhook signature error:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  switch (event.type) {
    case 'customer.subscription.created':
      console.log('Subscription created:', event.data.object.id);
      break;
    case 'customer.subscription.deleted':
      console.log('Subscription cancelled:', event.data.object.id);
      // TODO: revoke access in your database here
      break;
    case 'invoice.payment_failed':
      console.log('Payment failed for:', event.data.object.customer);
      // TODO: notify user / pause access
      break;
    default:
      console.log('Unhandled event:', event.type);
  }

  res.status(200).json({ received: true });
};

// Tell Vercel not to parse the body — Stripe needs the raw bytes to verify signature
export const config = { api: { bodyParser: false } };
