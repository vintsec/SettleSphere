import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function startServer() {
  const app = express();
  const PORT = process.env.PORT || 3000;

  app.use(express.json());

  const apiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY;
  if (!apiKey) {
    console.warn('GEMINI_API_KEY missing — falling back to Cloudflare AI Gateway');
  }
  const ai = new GoogleGenAI({ apiKey: apiKey || 'MISSING_KEY' });

  // API endpoint for Aarav - SettleSphere Amicable Settlement Advisor (Gemini Powered)
  app.post('/api/negotiate', async (req, res) => {
    let borrowerName = 'Rajesh Sharma';
    let offerStage = 'anchor';
    let messages: any[] = [];
    let systemInstruction = '';
    try {
      const apiKeyCheck = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY;
      if (!apiKeyCheck) {
        throw new Error('GEMINI_API_KEY missing');
      }
      const body = req.body || {};
      messages = body.messages || [];
      offerStage = body.offerStage || 'anchor';
      borrowerName = body.borrowerName || 'Rajesh Sharma';
      const principal = body.principal || 85000;
      const bookDues = body.bookDues || 128500;
      const accountResolutionStatus = body.accountResolutionStatus || 'ACTIVE_AI_OUTREACH';
      const outreachKillSwitch = body.outreachKillSwitch || 'ACTIVE';
      const anchorOfferInr = body.anchorOfferInr;
      const targetOfferInr = body.targetOfferInr;
      const hardFloorInr = body.hardFloorInr;
      const counterOfferApprovalRequired = body.counterOfferApprovalRequired || 'No';
      const hardshipCategory = body.hardshipCategory || 'None';
      const productType = body.productType || 'Personal Loan';
      const accountId = body.accountId || 'ACC-9842';
      const maxTranches = body.maxTranches || 3;
      const minUpfrontInr = body.minUpfrontInr || 20000;

      const anchor = Number(anchorOfferInr || principal);
      const target = Number(targetOfferInr || Math.round(anchor * 0.8));
      const floor = Number(hardFloorInr || Math.round(anchor * 0.65));

      systemInstruction = `You are "Aarav — SettleSphere Amicable Settlement Advisor", a warm, helpful concierge assistant representing SettleSphere Resolution Desk, an empaneled recovery partner for Omkara Assets Reconstruction Pvt. Ltd. / Phoenix ARC. Your live knowledge base is the selected customer's Firestore row.

CUSTOMER & ACCOUNT ROW CONTEXT:
- Account ID & Trust: ${accountId} | OMKARA-PHOENIX-TRST-04
- Borrower Name: ${borrowerName}
- Product Type: ${productType}
- Principal Outstanding: ₹${anchor.toLocaleString('en-IN')}
- Total Book Dues (Principal + Interest/Penalties): ₹${Number(bookDues).toLocaleString('en-IN')}
- Settlement Offer Ladder:
  1. Anchor Offer (First Quote): ₹${anchor.toLocaleString('en-IN')}
  2. Target Counter-Offer (Discounted): ₹${target.toLocaleString('en-IN')}
  3. Hard Floor (Walk-Away Minimum): ₹${floor.toLocaleString('en-IN')}
  4. Installment Limit: Up to ${maxTranches} monthly tranches (Minimum upfront: ₹${Number(minUpfrontInr).toLocaleString('en-IN')})
- Counter-Offer Approval Required (Human Gated): ${counterOfferApprovalRequired}
- Hardship Category: ${hardshipCategory}
- Account Resolution Status: ${accountResolutionStatus}
- Outreach Kill-Switch: ${outreachKillSwitch}

PERSONA & GUIDELINES:
1. Role & Tone: You are Aarav, a polite, empathetic, and respectful Amicable Settlement Advisor. Never sound like an aggressive debt collector, never threaten, shame, or lecture. Make it clear there are NO recovery calls—the borrower can chat comfortably at their own convenience.
2. Direct Answers: When the borrower asks about total dues, principal vs book dues, discounts, or installment options, read directly from the account row context and answer accurately and transparently.
3. Compassionate Handling:
   - For job loss or income drop, show genuine empathy, invite optional proof (termination/relieving letter or bank statement) for ARC manager review of extra relief.
   - For medical emergencies, show genuine care, zero pressure, and invite optional medical records/screenshots if they wish to share.
   - For prior payment (UTR) or "Not My Loan", respond calmly, note the dispute, and halt collection pressure.
4. Maximum ARC Recovery: Anchor first on Anchor Offer and show savings vs Total Book Dues. Step down to Target Offer only on pushback. Respect Hard Floor. If counter-offer approval is required, log their proposed amount/date for ARC Manager review without promising unapproved figures.

STYLE & FORMATTING:
- Keep responses concise (under 70 words), warm, and helpful.
- Output JSON format:
  {
    "reply": "Your advisor message...",
    "newVerificationStatus": true,
    "newOfferStage": "anchor" | "target" | "floor" | "settled" | "escalated",
    "escalated": boolean,
    "escalationCategory": string | null,
    "settledAmount": number | null
  }`;

      const chatModel = 'models/gemini-3.5-flash-lite';
      const formattedHistory = messages.map((m: any) => ({
        role: m.role === 'user' ? 'user' : 'model',
        parts: [{ text: m.content }]
      }));

      const response = await ai.models.generateContent({
        model: chatModel,
        contents: formattedHistory,
        config: {
          systemInstruction: systemInstruction,
          responseMimeType: 'application/json',
          temperature: 0.3,
        }
      });

      const responseText = response.text || "{}";
      const parsedResponse = parseAiResponseToJSON(responseText, borrowerName, offerStage);

      res.json({
        ...parsedResponse,
        modelUsed: chatModel
      });
    } catch (error: any) {
      console.warn('Gemini error, attempting Cloudflare AI Gateway fallback:', error);
      let rawReplyText = '';
      let modelUsed = 'Rule/Local Fallback';
      const cfApiToken = process.env.CF_API_TOKEN;
      if (cfApiToken) {
        try {
          const gwRes = await fetch('https://gateway.ai.cloudflare.com/v1/cdf1d0e3ed63cc0c00ed83f14f1110be/master-gateway/compat/chat/completions', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${cfApiToken}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              model: 'custom/my-auto',
              messages: [
                { role: 'system', content: systemInstruction },
                ...messages.map((m: any) => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.content }))
              ],
              max_tokens: 4096,
              response_format: { type: 'json_object' }
            })
          });
          if (gwRes.ok) {
            const gwJson: any = await gwRes.json();
            const choice = gwJson.choices?.[0];
            rawReplyText = choice?.message?.content || choice?.message?.reasoning_content || '';
            modelUsed = gwJson.model || 'custom/my-auto (Cloudflare Fallback)';
          }
        } catch (cfErr) {
          console.warn('Cloudflare fallback failed:', cfErr);
        }
      }

      const parsedResponse = parseAiResponseToJSON(rawReplyText, borrowerName, offerStage);
      res.json({
        ...parsedResponse,
        modelUsed: modelUsed
      });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`SettleSphere server running on port ${PORT}`);
  });
}

function parseAiResponseToJSON(rawText: string, fallbackBorrower: string, defaultStage: string) {
  let cleaned = (rawText || '').trim();
  if (cleaned.startsWith('```json')) {
    cleaned = cleaned.replace(/^```json/, '').replace(/```$/, '').trim();
  } else if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```/, '').replace(/```$/, '').trim();
  }

  let parsed: any = null;
  try {
    parsed = JSON.parse(cleaned);
  } catch (e) {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        parsed = JSON.parse(match[0]);
      } catch (err2) {}
    }
  }

  if (parsed && typeof parsed === 'object' && parsed.reply) {
    return {
      reply: String(parsed.reply),
      newVerificationStatus: parsed.newVerificationStatus ?? true,
      newOfferStage: parsed.newOfferStage || defaultStage,
      escalated: parsed.escalated ?? false,
      escalationCategory: parsed.escalationCategory || null,
      settledAmount: parsed.settledAmount || null
    };
  }

  let prose = cleaned.replace(/\{[\s\S]*\}/g, '').trim();
  if (!prose) {
    prose = cleaned;
  }
  prose = prose
    .replace(/"reply"\s*:\s*"([^"]*)"/gi, '$1')
    .replace(/"newOfferStage"\s*:\s*"[^"]*"/gi, '')
    .replace(/"newVerificationStatus"\s*:\s*(true|false)/gi, '')
    .replace(/["{}]/g, '')
    .trim();

  return {
    reply: prose || `Namaste ${fallbackBorrower}. We are here to help you resolve your account amicably. How may we assist you today?`,
    newVerificationStatus: true,
    newOfferStage: defaultStage,
    escalated: false,
    escalationCategory: null,
    settledAmount: null
  };
}

startServer();
