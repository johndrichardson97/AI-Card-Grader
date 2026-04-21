const Stripe = require('stripe');
const Anthropic = require('@anthropic-ai/sdk');

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { subscription_id, frontImage, backImage, cardType } = req.body;

  if (!subscription_id || !frontImage || !backImage) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  // Verify subscription is still active before serving the request
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  try {
    const subscription = await stripe.subscriptions.retrieve(subscription_id);
    if (subscription.status !== 'active') {
      return res.status(403).json({ error: 'Subscription is not active' });
    }
  } catch (err) {
    return res.status(403).json({ error: 'Could not verify subscription' });
  }

  // Call Claude API server-side (key never exposed to browser)
  const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

  const systemPrompt = `You are an expert trading card grading analyst with deep knowledge of PSA, BGS, and SGC grading standards. Always respond with ONLY valid JSON — no markdown, no extra text.`;

  const userPrompt = `Analyze these two images of a ${cardType === 'Any' ? '' : cardType + ' '}trading card — the first image is the FRONT and the second is the BACK.

Return ONLY this JSON:
{
  "cardName": "best guess at card name or 'Unknown card'",
  "overallGrade": 8.5,
  "gradeTier": "Near Mint-Mint",
  "gradeSummary": "one sentence overall assessment",
  "front": {
    "centering": { "score": 9, "note": "brief note" },
    "corners": { "score": 8, "note": "brief note" },
    "edges": { "score": 9, "note": "brief note" },
    "surface": { "score": 8, "note": "brief note" }
  },
  "back": {
    "centering": { "score": 9, "note": "brief note" },
    "corners": { "score": 8, "note": "brief note" },
    "edges": { "score": 9, "note": "brief note" },
    "surface": { "score": 8, "note": "brief note" }
  },
  "submissionTips": [
    "specific actionable tip",
    "specific actionable tip",
    "specific actionable tip"
  ],
  "worthSubmitting": true,
  "worthSubmittingReason": "brief reason"
}`;

  try {
    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1200,
      system: systemPrompt,
      messages: [{
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: frontImage } },
          { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: backImage } },
          { type: 'text', text: userPrompt }
        ]
      }]
    });

    const raw = message.content.map(b => b.text || '').join('');
    const clean = raw.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(clean);
    res.status(200).json(parsed);
  } catch (err) {
    console.error('Claude error:', err);
    res.status(500).json({ error: 'Analysis failed. Please try again.' });
  }
};
