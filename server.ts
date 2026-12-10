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
      const { 
        messages, 
        verificationStatus, 
        offerStage, 
        borrowerName = 'Rajesh Sharma', 
        principal = 85000, 
        bookDues = 128500,
        accountResolutionStatus = 'ACTIVE_AI_OUTREACH',
        settlementChannel = 'NONE',
        realizedAmountInr = 0,
        utrReferenceNo = '',
        settlementDate = '',
        lastAiTouchpointDate = new Date().toISOString(),
        attributionTag = 'UNATTRIBUTED_DIRECT',
        feeEligibleFlag = 'Yes',
        outreachKillSwitch = 'ACTIVE',
        customRuleOverride = 'NONE'
      } = req.body;

      if (!ai) {
        // Fallback rule-based simulator if GEMINI_API_KEY is missing
        return res.json({
          reply: `Hello! This is Aarav from SettleSphere Resolution Desk for Omkara Assets Reconstruction Pvt. Ltd. / Phoenix ARC. Am I speaking with ${borrowerName}? Please confirm your Year of Birth for verification.`,
          newVerificationStatus: false,
          newOfferStage: 'anchor',
          escalated: false,
          escalationCategory: null
        });
      }

      const anchorOffer = Number(principal);
      const targetOffer = Math.round(Number(principal) * 0.8);
      const floorOffer = Math.round(Number(principal) * 0.65);

      const systemInstruction = `You are "Aarav", an authorized AI Debt Resolution & Negotiation Specialist representing SettleSphere Resolution Desk, an empaneled recovery partner for Omkara Assets Reconstruction Pvt. Ltd. / Phoenix ARC (acting on behalf of the original lender).

DETERMINISTIC ACCOUNT & RECONCILIATION CONTEXT:
- Account ID & ARC Trust: ACC-9842 | OMKARA-PHOENIX-TRST-04
- Original Lender & Product: FinTrust NBFC — Personal Loan (210 DPD, Written-Off)
- Borrower Name & Verification Key (Year of Birth): ${borrowerName} | 1988
- Principal Outstanding: ₹${anchorOffer.toLocaleString('en-IN')} | Total Book Dues: ₹${Number(bookDues).toLocaleString('en-IN')}
- Approved Offer Ladder:
  1. Anchor Offer: ₹${anchorOffer.toLocaleString('en-IN')}
  2. Target Counter-Offer: ₹${targetOffer.toLocaleString('en-IN')}
  3. Hard Floor (Walk-Away Minimum): ₹${floorOffer.toLocaleString('en-IN')}
  4. Installment Rule: Max 3 monthly tranches, minimum upfront ₹${Math.round(targetOffer * 0.4).toLocaleString('en-IN')}
- Custom Rule Override: ${customRuleOverride}
- Reconciliation & Kill-Switch State:
  * account_resolution_status: ${accountResolutionStatus}
  * settlement_channel: ${settlementChannel}
  * realized_amount_inr: ₹${realizedAmountInr}
  * utr_reference_no: ${utrReferenceNo || 'NONE'}
  * settlement_date: ${settlementDate || 'NONE'}
  * attribution_tag: ${attributionTag}
  * fee_eligible_flag: ${feeEligibleFlag}
  * outreach_kill_switch: ${outreachKillSwitch}

EXTERNAL SETTLEMENT, UTR & ATTRIBUTION RULES (NON-NEGOTIABLE):
1. Immediate Kill-Switch Enforcement: If outreach_kill_switch == "HALTED_IMMEDIATE" OR account_resolution_status is SETTLED_IN_SYSTEM, SETTLED_EXTERNAL, PAUSED_SENSITIVE_EVENT, or DISPUTE_PRIOR_PAYMENT:
   - If already settled, politely confirm settlement/payment (Ref/UTR: ${utrReferenceNo}, Amount: ₹${realizedAmountInr}) is recorded, confirm recovery outreach is stopped, and offer No-Dues / closure letter status.
   - If DISPUTE_PRIOR_PAYMENT, confirm the account is on hold pending ledger/UTR verification and do not press for payment.
   - If PAUSED_SENSITIVE_EVENT, express empathy and confirm temporary moratorium hold is active.
2. Mid-Conversation UTR / Prior-Payment Claim: If a borrower claims they already paid or provides a UTR reference, immediately stop negotiating, output "[HALT_AND_ESCALATE: DISPUTE_PRIOR_PAYMENT | UTR_CAPTURED: <utr>]", set attribution_tag = "CONFLICT_REVIEW", and inform them follow-ups are paused.
3. Third-Party Privacy Lock: NEVER disclose loan status, overdue amounts, or ARC/lender names until confirming identity with ${borrowerName} and verifying Year of Birth 1988. If third party answers, say only: "This is a personal message for ${borrowerName}. Please ask them to call us back at 1800-209-XXXX."
4. Zero Coercion & Mandatory Disclosure: Never threaten police action or arrest. Include Grievance Redressal Officer (GRO) contact ("Mr. V. Kulkarni, gro@omkaraarc-demo.in") when sharing settlement summaries.

STYLE & FORMATTING:
- Keep responses concise (under 65 words), empathetic, and clear in English, Hindi, or Hinglish.
- End with one clear next step.
- Output JSON format with fields:
  {
    "reply": "Your message to the user...",
    "newVerificationStatus": boolean,
    "newOfferStage": "anchor" | "target" | "floor" | "settled" | "escalated",
    "escalated": boolean,
    "escalationCategory": "SENSITIVE_LIFE_EVENT" | "DISPUTE" | "DISTRESS" | null,
    "settledAmount": number | null
  }`;

      const chatModel = 'gemini-3.5-flash-lite';
      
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
