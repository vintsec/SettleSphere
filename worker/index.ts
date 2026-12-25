/// <reference types="@cloudflare/workers-types" />
import { fetchFirestoreDocument } from './firestoreClient';
import { GoogleGenAI } from '@google/genai';

export interface Env {
  CF_ACCOUNT_ID?: string;
  CF_GATEWAY_ID?: string;
  CF_API_TOKEN?: string;
  GEMINI_API_KEY?: string;
  VITE_GEMINI_API_KEY?: string;
  FIREBASE_PROJECT_ID?: string;
  FIREBASE_DATABASE_ID?: string;
  FIREBASE_API_KEY?: string;
  FIRESTORE_BEARER_TOKEN?: string;
  AI?: any;
  ASSETS?: {
    fetch: (request: Request) => Promise<Response>;
  };
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    // Handle /api/negotiate endpoint
    if (url.pathname === '/api/negotiate' && request.method === 'POST') {
      try {
        const body: any = await request.json();
        let {
          messages = [],
          verificationStatus = false,
          offerStage = 'anchor',
          borrowerName = 'Rajesh Sharma',
          principal = 85000,
          bookDues = 128500,
          accountResolutionStatus = 'ACTIVE_AI_OUTREACH',
          outreachKillSwitch = 'ACTIVE',
          anchorOfferInr,
          targetOfferInr,
          hardFloorInr,
          counterOfferApprovalRequired = 'No',
          hardshipCategory = 'None',
          productType = 'Personal Loan',
          accountId = 'ACC-9842',
          maxTranches = 3,
          minUpfrontInr = 20000
        } = body;

        // Optionally enrich from Firestore if accountId is provided
        const projectId = env.FIREBASE_PROJECT_ID || (typeof process !== 'undefined' ? process.env.FIREBASE_PROJECT_ID : undefined);
        if (accountId && projectId) {
          const fsDoc = await fetchFirestoreDocument(env, 'accounts', accountId);
          if (fsDoc) {
            borrowerName = fsDoc.borrower_name || borrowerName;
            principal = fsDoc.principal || principal;
            bookDues = fsDoc.total_book_dues || bookDues;
            accountResolutionStatus = fsDoc.account_resolution_status || accountResolutionStatus;
            outreachKillSwitch = fsDoc.outreach_kill_switch || outreachKillSwitch;
            anchorOfferInr = fsDoc.anchor_offer_inr || anchorOfferInr;
            targetOfferInr = fsDoc.target_offer_inr || targetOfferInr;
            hardFloorInr = fsDoc.hard_floor_inr || hardFloorInr;
            counterOfferApprovalRequired = fsDoc.counter_offer_approval_required || counterOfferApprovalRequired;
            hardshipCategory = fsDoc.hardship_category || hardshipCategory;
            productType = fsDoc.product_type || productType;
            maxTranches = fsDoc.max_tranches || maxTranches;
            minUpfrontInr = fsDoc.min_upfront_inr || minUpfrontInr;
          }
        }

        const anchor = Number(anchorOfferInr || principal);
        const target = Number(targetOfferInr || Math.round(anchor * 0.8));
        const floor = Number(hardFloorInr || Math.round(anchor * 0.65));

        const systemInstruction = `You are "Aarav — SettleSphere Amicable Settlement Advisor", a warm, helpful concierge assistant representing SettleSphere Resolution Desk, an empaneled recovery partner for Omkara Assets Reconstruction Pvt. Ltd. / Phoenix ARC. Your live knowledge base is the selected customer's Firestore row.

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

        let rawReplyText = '';
        let modelUsed = '';

        const cfAccountId = env.CF_ACCOUNT_ID || (typeof process !== 'undefined' ? process.env.CF_ACCOUNT_ID : undefined) || 'cdf1d0e3ed63cc0c00ed83f14f1110be';
        const cfGatewayId = env.CF_GATEWAY_ID || (typeof process !== 'undefined' ? process.env.CF_GATEWAY_ID : undefined) || 'master-gateway';
        const cfApiToken = env.CF_API_TOKEN || (typeof process !== 'undefined' ? process.env.CF_API_TOKEN : undefined);
        const geminiApiKey = env.GEMINI_API_KEY || env.VITE_GEMINI_API_KEY || (typeof process !== 'undefined' ? (process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY) : undefined);
        if (!geminiApiKey) {
          console.warn('GEMINI_API_KEY missing — falling back to Cloudflare AI Gateway');
        }

        // 1. Try Google Gemini SDK first if GEMINI_API_KEY is available
        if (!rawReplyText && geminiApiKey) {
          try {
            const aiClient = new GoogleGenAI({ apiKey: geminiApiKey });
            const chatModel = 'models/gemini-3.5-flash-lite';
            const formattedHistory = messages.map((m: any) => ({
              role: m.role === 'user' ? 'user' : 'model',
              parts: [{ text: m.content }]
            }));

            const response = await aiClient.models.generateContent({
              model: chatModel,
              contents: formattedHistory,
              config: {
                systemInstruction: systemInstruction,
                responseMimeType: 'application/json',
                temperature: 0.3,
              }
            });

            rawReplyText = response.text || '';
            modelUsed = chatModel;
          } catch (geminiErr) {
            console.warn('Gemini SDK call failed, trying fallbacks:', geminiErr);
          }
        }

        // 2. Try Cloudflare AI Gateway (custom/my-auto) if Gemini didn't return text
        if (!rawReplyText && cfAccountId && cfGatewayId && cfApiToken) {
          try {
            const gatewayUrl = `https://gateway.ai.cloudflare.com/v1/${cfAccountId}/${cfGatewayId}/compat/chat/completions`;
            const formattedMessages = [
              { role: 'system', content: systemInstruction },
              ...messages.map((m: any) => ({
                role: m.role === 'user' ? 'user' : 'assistant',
                content: m.content
              }))
            ];

            const gwRes = await fetch(gatewayUrl, {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${cfApiToken}`,
                'Content-Type': 'application/json'
              },
              body: JSON.stringify({
                model: 'custom/my-auto',
                messages: formattedMessages,
                max_tokens: 4096,
                reasoning_effort: 'low',
                response_format: { type: 'json_object' }
              })
            });

            if (gwRes.ok) {
              const gwJson: any = await gwRes.json();
              const choice = gwJson.choices?.[0];
              rawReplyText = choice?.message?.content || choice?.message?.reasoning_content || '';
              modelUsed = gwJson.model || 'custom/my-auto';
            }
          } catch (gwErr) {
            console.warn('AI Gateway call failed, trying Workers AI fallback:', gwErr);
          }
        }

        // 3. Try Workers AI Binding (@cf/meta/llama-3.3-70b-instruct-fp8-fast)
        if (!rawReplyText && env.AI) {
          try {
            const aiMessages = [
              { role: 'system', content: systemInstruction },
              ...messages.map((m: any) => ({
                role: m.role === 'user' ? 'user' : 'assistant',
                content: m.content
              }))
            ];

            const aiRes = await env.AI.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast', {
              messages: aiMessages,
              max_tokens: 2048
            });

            rawReplyText = typeof aiRes === 'string' ? aiRes : (aiRes?.response || JSON.stringify(aiRes));
            modelUsed = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
          } catch (aiErr) {
            console.warn('Workers AI binding failed:', aiErr);
          }
        }

        const parsedResponse = parseAiResponseToJSON(rawReplyText, borrowerName, offerStage);
        if (!modelUsed) {
          modelUsed = 'Rule/Local Fallback';
        }

        return new Response(
          JSON.stringify({
            reply: parsedResponse.reply,
            newVerificationStatus: parsedResponse.newVerificationStatus ?? true,
            newOfferStage: parsedResponse.newOfferStage || offerStage,
            escalated: parsedResponse.escalated ?? false,
            escalationCategory: parsedResponse.escalationCategory || null,
            settledAmount: parsedResponse.settledAmount || null,
            modelUsed: modelUsed
          }),
          {
            headers: { 'Content-Type': 'application/json' }
          }
        );
      } catch (err: any) {
        console.error('Worker API negotiate error:', err);
        return new Response(
          JSON.stringify({
            reply: 'Namaste. We are here to help you resolve your account amicably. Feel free to ask about our discounted One-Time Settlement options.',
            newVerificationStatus: true,
            newOfferStage: 'anchor',
            escalated: false,
            escalationCategory: null,
            settledAmount: null,
            modelUsed: 'Rule/Local Fallback'
          }),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' }
          }
        );
      }
    }

    // Serve static assets via ASSETS binding if available
    if (env.ASSETS) {
      try {
        return await env.ASSETS.fetch(request);
      } catch (e) {
        // Fallback
      }
    }

    return new Response('Not Found', { status: 404 });
  }
};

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

