# Card Grader AI — Deployment Guide

## Project Structure
```
card-grader/
├── public/
│   └── index.html          # Full frontend (paywall + app)
├── api/
│   ├── create-checkout.js  # Starts Stripe checkout session
│   ├── verify-subscription.js  # Verifies payment after redirect
│   ├── analyze.js          # Proxies Claude API (keeps key secret)
│   └── webhook.js          # Handles Stripe subscription events
├── .env.example            # Copy to .env.local with your real keys
├── vercel.json             # Routing config
└── package.json
```

---

## Step 1 — Set up Stripe

1. Log into [stripe.com](https://stripe.com)
2. Go to **Products** → **Add product**
   - Name: "Card Grader AI"
   - Price: $4.99 / month / recurring
3. Copy the **Price ID** (starts with `price_...`)
4. Go to **Developers → Webhooks** → **Add endpoint**
   - URL: `https://your-app.vercel.app/api/webhook`
   - Events to listen for: `customer.subscription.created`, `customer.subscription.deleted`, `invoice.payment_failed`
5. Copy the **Webhook signing secret** (starts with `whsec_...`)
6. Go to **Developers → API Keys** and copy your **Secret key** (`sk_live_...`)

### Stripe Customer Portal (for cancellations)
1. Go to **Settings → Customer Portal** in Stripe Dashboard
2. Enable it and copy the portal link
3. In `public/index.html`, replace `https://billing.stripe.com/p/login/your_portal_id` with your real portal URL

---

## Step 2 — Deploy to Vercel

### Option A: Vercel CLI (recommended)
```bash
npm install -g vercel
cd card-grader
vercel
```

### Option B: Vercel Dashboard
1. Push this folder to a GitHub repo
2. Go to [vercel.com](https://vercel.com) → New Project → import your repo
3. Vercel auto-detects the `api/` folder

---

## Step 3 — Add Environment Variables in Vercel

In your Vercel project → **Settings → Environment Variables**, add:

| Key | Value |
|-----|-------|
| `ANTHROPIC_API_KEY` | Your Anthropic API key |
| `STRIPE_SECRET_KEY` | Your Stripe secret key |
| `STRIPE_PRICE_ID` | Your $4.99/month price ID |
| `STRIPE_WEBHOOK_SECRET` | Your webhook signing secret |
| `APP_URL` | Your Vercel app URL (e.g. `https://card-grader.vercel.app`) |

---

## Step 4 — Test the Flow

1. Visit your app URL — you should see the paywall
2. Click Subscribe → Stripe checkout opens
3. Use Stripe test card `4242 4242 4242 4242` (any future date, any CVC)
4. After payment you're redirected back and granted access
5. Upload front + back of a card and analyze

---

## How the Paywall Works

- User lands on the paywall screen
- Clicking Subscribe hits `/api/create-checkout` → redirects to Stripe
- After payment, Stripe redirects back with `?session_id=...&subscribed=true`
- `/api/verify-subscription` confirms the session is paid and active
- `subscription_id` is stored in `localStorage` for returning visits
- Every analyze request hits `/api/analyze` which re-verifies the subscription with Stripe before calling Claude — so cancelled users are blocked server-side

---

## Local Development

```bash
npm install
cp .env.example .env.local   # Fill in your real keys
npx vercel dev               # Runs frontend + API routes locally
```

---

## Upgrading Later

- **Add a database** (e.g. Supabase) to store grading history per user
- **Add user accounts** with Clerk or Supabase Auth
- **Multiple tiers**: add a Pro price in Stripe and gate features by plan
