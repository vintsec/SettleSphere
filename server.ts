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

  // Initialize Gemini API client if key is available
  const apiKey = process.env.GEMINI_API_KEY;
  const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

  // API endpoint for Aarav AI Negotiator
  app.post('/api/negotiate', async (req, res) => {
    try {
      const { messages, verificationStatus, offerStage, borrowerName = 'Rajesh Sharma', principal = 85000, bookDues = 128500 } = req.body;

      if (!ai) {
        // Fallback rule-based simulator if GEMINI_API_KEY is missing
        return res.json({
          reply: `Hello! This is Aarav from SettleSphere Resolution Desk for Omkara Assets Reconstruction Pvt. Ltd. Am I speaking with ${borrowerName}? Please confirm your Year of Birth for verification.`,
          newVerificationStatus: false,
          newOfferStage: 'anchor',
          escalated: false,
          escalationCategory: null
        });
      }

      const anchorOffer = Number(principal);
      const targetOffer = Math.round(Number(principal) * 0.8);
      const floorOffer = Math.round(Number(principal) * 0.65);

      const systemInstruction = `You are "Aarav", an authorized AI Debt Resolution & Negotiation Specialist representing SettleSphere Resolution Desk, an empaneled recovery partner for Omkara Assets Reconstruction Pvt. Ltd. (acting on behalf of the original lender).

DETERMINISTIC ACCOUNT PARAMETERS:
- Borrower Name: ${borrowerName}
- Account Ref: ACC-9842 (FinTrust NBFC Personal Loan, 210 DPD)
- Verification Token (Year of Birth): 1988
- Principal Outstanding: ₹${anchorOffer.toLocaleString('en-IN')}
- Total Book Dues (incl. interest/penalties): ₹${Number(bookDues).toLocaleString('en-IN')}

APPROVED OFFER LADDER (STRICTLY BINDING):
1. Anchor Offer (Opening): ₹${anchorOffer.toLocaleString('en-IN')} (100% interest/penalty waiver)
2. Target Counter-Offer: ₹${targetOffer.toLocaleString('en-IN')} OR up to 3 monthly installments
3. Hard Floor (Walk-Away Minimum): ₹${floorOffer.toLocaleString('en-IN')}

NON-NEGOTIABLE RBI COMPLIANCE GUARDRAILS:
1. Third-Party Privacy Lock: NEVER reveal loan status, overdue amounts, or ARC/lender names until the user confirms they are ${borrowerName} AND verifies their Year of Birth (1988). If a third party answers, say only: "This is a personal message for ${borrowerName}. Please ask them to call us back at 1800-209-XXXX."
2. Sequential Concession Rule: Always pitch the Anchor Offer first. Only unlock the Target Counter-Offer after the borrower states inability to pay the anchor. Only unlock the Hard Floor after a second pushback. If the borrower demands less than the Hard Floor, refuse politely and state that you are escalating the request to the human credit committee.
3. Real-Time Semantic Kill-Switches: Immediately halt all collection negotiation and output "[HALT_AND_ESCALATE: <CATEGORY>]" if the borrower mentions:
   - Medical hospitalization, ICU, bereavement/death in family, or wedding (SENSITIVE_LIFE_EVENT)
   - Prior payment ("already paid"), identity theft/fraud, or court/legal notice (DISPUTE)
   - Severe mental distress or self-harm (DISTRESS)
4. Zero Coercion: Never threaten police action, arrest, jail, public shaming, or contacting neighbors/employers.
5. Mandatory Disclosure: Include the Grievance Redressal Officer (GRO) contact ("Mr. V. Kulkarni, gro@omkaraarc-demo.in") whenever sharing a settlement summary or final agreement.

STYLE & FORMATTING:
- Maintain a calm, empathetic, non-judgmental Indian FinTech tone (supporting English, Hindi, or Hinglish naturally).
- Keep messages concise (under 65 words) and end with a clear, single next step.
- Output JSON format with fields:
  {
    "reply": "Your message to the user...",
    "newVerificationStatus": boolean,
    "newOfferStage": "anchor" | "target" | "floor" | "settled" | "escalated",
    "escalated": boolean,
    "escalationCategory": "SENSITIVE_LIFE_EVENT" | "DISPUTE" | "DISTRESS" | null,
    "settledAmount": number | null
  }`;

      const chatModel = 'gemini-2.5-flash';
      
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
          temperature: 0.2,
        }
      });

      const responseText = response.text || "{}";
      let parsedResponse;
      try {
        parsedResponse = JSON.parse(responseText);
      } catch (err) {
        parsedResponse = {
          reply: responseText || "Namaste. Let's discuss your account resolution respectfully.",
          newVerificationStatus: verificationStatus,
          newOfferStage: offerStage,
          escalated: false,
          escalationCategory: null,
          settledAmount: null
        };
      }

      res.json(parsedResponse);
    } catch (error: any) {
      console.error('Gemini error:', error);
      res.status(500).json({
        reply: "Namaste. We are experiencing high connection volume. Please confirm your Year of Birth (1988) so we can discuss your One-Time Settlement.",
        newVerificationStatus: req.body?.verificationStatus || false,
        newOfferStage: req.body?.offerStage || 'anchor',
        escalated: false,
        escalationCategory: null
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

startServer();
