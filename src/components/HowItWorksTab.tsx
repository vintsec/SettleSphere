import React, { useState } from 'react';
import {
  Sparkles, MessageSquare, ArrowRight, Database, PhoneOff, XCircle,
  HeartHandshake, CheckCircle2, ChevronRight, ChevronDown, Zap, GitBranch
} from 'lucide-react';
import { AccountRecord } from '../lib/firebase';

interface HowItWorksTabProps {
  accounts: AccountRecord[];
  onNavigateTab: (tab: 'overview' | 'how_it_works' | 'whatsapp_agent' | 'sheet1_manager' | 'sheet3_dailylog' | 'sheet2_master') => void;
}

export default function HowItWorksTab({ accounts, onNavigateTab }: HowItWorksTabProps) {
  const [activeStep, setActiveStep] = useState(0);
  const [ladderTier, setLadderTier] = useState<'anchor' | 'target' | 'floor'>('anchor');
  const [openScenario, setOpenScenario] = useState<number>(0);

  const settledStatuses = ['SETTLED_IN_SYSTEM', 'SETTLED_EXTERNAL'];
  const openAccounts = accounts.filter(
    (a) => !settledStatuses.includes((a.account_resolution_status || a.status || '').toUpperCase())
  );

  const totalAccounts = accounts.length || 30;
  const openCount = openAccounts.length || 20;
  const openDues = openAccounts.reduce((s, a) => s + (Number(a.total_book_dues) || 0), 0) || 2875500;
  const anchorSum = openAccounts.reduce((s, a) => s + (Number(a.anchor_offer_inr) || 0), 0) || 1560150;
  const targetSum = openAccounts.reduce((s, a) => s + (Number(a.target_offer_inr) || 0), 0) || 1213700;
  const floorSum = openAccounts.reduce((s, a) => s + (Number(a.hard_floor_inr) || 0), 0) || 945150;
  const realizedSum = accounts.reduce((s, a) => s + (Number(a.realized_amount_inr) || 0), 0) || 606250;

  const steps = [
    {
      num: '01',
      title: 'No-Pressure WhatsApp Opening & YOB Check',
      tag: 'Borrower-Paced Entry',
      desc: 'Replaces cold recovery calls with a warm WhatsApp greeting in the borrower’s language, confirming Year of Birth before sharing account specifics.',
      bullets: [
        'Explicitly assures zero intrusive recovery calls—chat at your convenience',
        'Verifies YOB/identity before disclosing dues or OTS terms',
        'Honors RBI Fair Practices Code windows (08:00–19:00 IST)'
      ],
      sender: 'Aarav • SettleSphere Desk',
      preview: 'Namaste Sunita ji. No recovery calls—feel free to chat comfortably here at your convenience regarding an amicable One-Time Settlement offer.'
    },
    {
      num: '02',
      title: 'Real-Time Firestore Row Grounding',
      tag: '51-Column Ledger Context',
      desc: 'Reads the selected customer document directly from Firestore so every answer on total dues, principal, and eligibility is exact.',
      bullets: [
        'Answers total dues & principal directly from live Firestore fields',
        'Checks OUTREACH_KILL_SWITCH before sending any payment prompt',
        'Detects prior UTR disputes, moratorium holds, or "Not My Loan" immediately'
      ],
      sender: 'Firestore Context Engine',
      preview: 'ACC-9842 · Principal: ₹85,000 · Book Dues: ₹1,28,500 · Anchor: ₹85,000 · Target: ₹68,000 · Floor: ₹55,250'
    },
    {
      num: '03',
      title: 'Compassionate Ladder & Manager Gating',
      tag: 'Margin-Safe AI Negotiation',
      desc: 'Gemini-first reasoning (with automatic Cloudflare AI fallback) steps carefully from Anchor to Target to Floor while routing steeper counter-offers to the ARC Manager.',
      bullets: [
        'Protects ARC recovery margins—never drops straight to Hard Floor',
        'Pauses for ARC Manager approval when counter_offer_approval_required = Yes',
        'Invites optional job-loss or medical proof for compassionate relief'
      ],
      sender: 'Aarav • Offer Guardrail',
      preview: 'I have logged your ₹52,000 counter-offer request and routed it to our ARC Manager for sign-off. I will update you right here.'
    },
    {
      num: '04',
      title: 'Instant WhatsApp UPI Links & PTP Loop',
      tag: 'Conversion & Follow-Up',
      desc: 'Locks in Promise-to-Pay (PTP) dates, issues WhatsApp UPI links, and follows up empathetically if a promised date is missed.',
      bullets: [
        'Tracks PTP_PROMISE_DATE, committed INR, and 45-day attribution tags',
        'Engages HALTED_IMMEDIATE kill-switch automatically upon settlement',
        'References prior commitments warmly without scolding on missed PTPs'
      ],
      sender: 'WhatsApp UPI Settlement',
      preview: 'Your OTS UPI link for ₹68,000 (Ref: OMKARA-9842-OTS) is ready. Once paid, your No-Dues workflow triggers automatically.'
    },
    {
      num: '05',
      title: '3-Sheet Bi-Directional Sync & Audit Trail',
      tag: 'ARC Governance & ROI',
      desc: 'Synchronizes every chat outcome across Manager Upload, Firebase Master, and Yesterday vs. Today Daily Log in real time.',
      bullets: [
        'Yesterday vs. Today intent deltas highlight ready-to-close borrowers',
        'Automated CSV backup snapshots & rollback protection on uploads',
        'Immutable audit trail & GCS artifact links for compliance review'
      ],
      sender: 'ARC Manager Dashboard',
      preview: `Synced ${totalAccounts} accounts · Realized: ₹${realizedSum.toLocaleString('en-IN')} · Open Dues: ₹${openDues.toLocaleString('en-IN')}`
    }
  ];

  const ladderData = {
    anchor: {
      title: '1. Anchor OTS (Opening Offer)',
      badge: 'Highest ARC Margin',
      amount: anchorSum,
      text: 'Opens warmly with Anchor OTS—highlighting substantial waiver relief off total book dues while maximizing principal recovery.',
      quote: '"Your total dues are ₹1,28,500. Under our amicable OTS window, we can close your account cleanly at ₹85,000—waiving ₹43,500."'
    },
    target: {
      title: '2. Target OTS (Structured Relief)',
      badge: 'Pushback Step-Down',
      amount: targetSum,
      text: 'Unlocked only on genuine cash-flow pushback, pairing a calibrated discount with structured monthly tranches and upfront commitment.',
      quote: '"To make this manageable, I can unlock our Target OTS of ₹68,000 across up to 3 tranches starting with ₹21,250 upfront."'
    },
    floor: {
      title: '3. Hard Floor (Final Walk-Away)',
      badge: 'Protected Floor / Verified Hardship',
      amount: floorSum,
      text: 'Strict trustee minimum reserved for verified hardship cases (job loss / medical proof) or final deal closure.',
      quote: '"With your verified job-loss proof, our trustees allow a final walk-away floor of ₹55,250. Shall I share the UPI link?"'
    }
  }[ladderTier];

  const scenarios = [
    {
      title: 'Standard OTS Auto-Ladder',
      tag: 'ACTIVE_AI_OUTREACH',
      sample: 'Rajesh Sharma (ACC-9842) · Personal Loan · 210 DPD',
      detail: 'Starts at ₹85,000 Anchor OTS, steps to ₹68,000 Target only on pushback, and protects ₹55,250 Hard Floor.'
    },
    {
      title: 'Human-Gated Counter-Offer',
      tag: 'PENDING_MANAGER_QUOTE_APPROVAL',
      sample: 'Neha Kapoor (ACC-9853) · Credit Card · 540 DPD',
      detail: 'When counter_offer_approval_required = Yes, captures borrower amount/date and holds discount release for ARC Manager approval.'
    },
    {
      title: 'Compassionate Hardship & GCS Proof',
      tag: 'HARDSHIP_VERIFICATION',
      sample: 'Vikram Singh (ACC-9849) · Job Loss / Medical Proof',
      detail: 'Zero-pressure empathy; invites optional termination letter or medical records (stored to GCS) for flexible tranche or moratorium relief.'
    },
    {
      title: 'Prior-Payment UTR Dispute & Kill-Switch',
      tag: 'CONFLICT_REVIEW · HALTED_IMMEDIATE',
      sample: 'Ananya Deshmukh (ACC-9845) · Already Paid Claim',
      detail: 'Stops collection demands immediately, logs UTR for reconciliation, and engages HALTED_IMMEDIATE outreach kill-switch.'
    }
  ];

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Hero & Live Pool Snapshot */}
      <section className="bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/40 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5" /> Messaging-First 180+ DPD Retail OTS Architecture
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight leading-tight">
              Turn Dormant Retail Write-Offs Into <span className="text-emerald-400">Amicable WhatsApp Settlements</span>
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              SettleSphere AI replaces unanswered recovery calls with respectful, borrower-paced WhatsApp conversations grounded in your live Firestore ledger—protecting ARC margins while treating borrowers with dignity.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                onClick={() => onNavigateTab('whatsapp_agent')}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold flex items-center gap-2 transition cursor-pointer"
              >
                <MessageSquare className="w-4 h-4" /> Try Live WhatsApp Simulator <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => onNavigateTab('sheet2_master')}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs sm:text-sm font-bold flex items-center gap-2 transition cursor-pointer"
              >
                <Database className="w-4 h-4 text-emerald-400" /> Inspect {totalAccounts}-Account Ledger
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 bg-slate-950/80 border border-slate-800 rounded-2xl p-5 grid grid-cols-2 gap-3">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
              <p className="text-[11px] text-slate-400">Already Realized</p>
              <p className="text-lg font-extrabold text-emerald-400 mt-0.5">₹{realizedSum.toLocaleString('en-IN')}</p>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
              <p className="text-[11px] text-slate-400">Open Book Dues ({openCount})</p>
              <p className="text-lg font-extrabold text-white mt-0.5">₹{openDues.toLocaleString('en-IN')}</p>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
              <p className="text-[11px] text-slate-400">Anchor OTS Headroom</p>
              <p className="text-lg font-extrabold text-sky-400 mt-0.5">₹{anchorSum.toLocaleString('en-IN')}</p>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
              <p className="text-[11px] text-slate-400">Protected Hard Floor</p>
              <p className="text-lg font-extrabold text-amber-400 mt-0.5">₹{floorSum.toLocaleString('en-IN')}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Voice vs Messaging Comparison */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-3">
          <div className="flex items-center gap-2 text-rose-400 font-bold text-sm">
            <PhoneOff className="w-5 h-5" /> Why Legacy Voice Calling Stalls in 180+ DPD
          </div>
          <ul className="space-y-2 text-xs sm:text-sm text-slate-300">
            <li className="flex items-start gap-2"><XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" /> Under 6% pickup on cold recovery dials; high borrower call anxiety.</li>
            <li className="flex items-start gap-2"><XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" /> Uncontrolled waivers or unapproved discounts leaking ARC margin.</li>
            <li className="flex items-start gap-2"><XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" /> Paid UTRs, medical holds, and missed PTPs chased repeatedly across static sheets.</li>
          </ul>
        </div>
        <div className="bg-slate-900 border border-emerald-500/30 rounded-2xl p-6 space-y-3">
          <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
            <HeartHandshake className="w-5 h-5" /> The SettleSphere WhatsApp &amp; Firestore Advantage
          </div>
          <ul className="space-y-2 text-xs sm:text-sm text-slate-300">
            <li className="flex items-start gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" /> Borrower-paced WhatsApp chat with zero recovery-call pressure.</li>
            <li className="flex items-start gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" /> Governed Anchor → Target → Floor ladder with human-gated counter-offers.</li>
            <li className="flex items-start gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" /> Real-time Firestore kill-switches and 3-sheet sync on every update.</li>
          </ul>
        </div>
      </section>

      {/* Interactive 5-Step Loop + 3-Sheet Sync SVG */}
      <section className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-6">
        <h3 className="text-xl font-extrabold text-white">5-Step Compassionate Resolution Loop</h3>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {steps.map((s, idx) => (
            <button
              key={s.num}
              onClick={() => setActiveStep(idx)}
              className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                activeStep === idx ? 'bg-emerald-600/20 border-emerald-500 text-white' : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-mono font-bold text-emerald-400">
                <span>STEP {s.num}</span>
                <ChevronRight className="w-4 h-4" />
              </div>
              <p className="text-xs font-bold mt-1 line-clamp-2">{s.title}</p>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 bg-slate-950 border border-slate-800 rounded-2xl p-5">
          <div className="lg:col-span-7 space-y-3">
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-[11px] font-mono font-bold">
              {steps[activeStep].tag}
            </span>
            <h4 className="text-lg font-extrabold text-white">{steps[activeStep].num}. {steps[activeStep].title}</h4>
            <p className="text-xs sm:text-sm text-slate-300">{steps[activeStep].desc}</p>
            <ul className="space-y-1.5">
              {steps[activeStep].bullets.map((b, i) => (
                <li key={i} className="flex items-start gap-2 text-xs text-slate-300">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" /> <span>{b}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between space-y-3">
            <p className="text-xs font-bold text-emerald-400">{steps[activeStep].sender}</p>
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 text-xs text-slate-200 leading-relaxed">
              {steps[activeStep].preview}
            </div>
            <button
              onClick={() => onNavigateTab('whatsapp_agent')}
              className="text-xs font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 self-end cursor-pointer"
            >
              Test in WhatsApp Agent <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 overflow-x-auto">
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Bi-Directional 3-Sheet &amp; Firestore Sync</p>
          <svg viewBox="0 0 900 155" className="w-full min-w-[640px] h-auto">
            <defs>
              <marker id="arrEm" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#10b981" />
              </marker>
            </defs>
            <rect x="10" y="18" width="245" height="120" rx="12" fill="#0f172a" stroke="#334155" strokeWidth="1.5" />
            <text x="26" y="44" fill="#38bdf8" fontSize="11" fontWeight="bold">SHEET 1 · MANAGER UPLOAD</text>
            <text x="26" y="66" fill="#e2e8f0" fontSize="10.5">• Anchor / Target / Hard Floor</text>
            <text x="26" y="86" fill="#e2e8f0" fontSize="10.5">• Counter-Offer Approval Gate</text>
            <text x="26" y="106" fill="#94a3b8" fontSize="10">• Auto-Backup &amp; CSV Rollback</text>

            <line x1="260" y1="68" x2="322" y2="68" stroke="#10b981" strokeWidth="2" markerEnd="url(#arrEm)" />
            <line x1="322" y1="92" x2="260" y2="92" stroke="#10b981" strokeWidth="2" markerEnd="url(#arrEm)" />

            <rect x="328" y="10" width="248" height="136" rx="14" fill="#064e3b" fillOpacity="0.35" stroke="#10b981" strokeWidth="2" />
            <text x="344" y="38" fill="#34d399" fontSize="11" fontWeight="bold">SHEET 2 · FIRESTORE MASTER</text>
            <text x="344" y="58" fill="#ffffff" fontSize="10.5" fontWeight="bold">+ Aarav WhatsApp AI Engine</text>
            <text x="344" y="78" fill="#cbd5e1" fontSize="10.5">• Gemini-First + Cloudflare AI</text>
            <text x="344" y="98" fill="#cbd5e1" fontSize="10.5">• UPI Links, UTR &amp; Kill-Switch</text>
            <text x="344" y="118" fill="#6ee7b7" fontSize="10">• Real-Time onSnapshot Sync</text>

            <line x1="582" y1="68" x2="644" y2="68" stroke="#10b981" strokeWidth="2" markerEnd="url(#arrEm)" />
            <line x1="644" y1="92" x2="582" y2="92" stroke="#10b981" strokeWidth="2" markerEnd="url(#arrEm)" />

            <rect x="650" y="18" width="240" height="120" rx="12" fill="#0f172a" stroke="#334155" strokeWidth="1.5" />
            <text x="666" y="44" fill="#fbbf24" fontSize="11" fontWeight="bold">SHEET 3 · DAILY LOG</text>
            <text x="666" y="66" fill="#e2e8f0" fontSize="10.5">• Yesterday vs. Today Delta</text>
            <text x="666" y="86" fill="#e2e8f0" fontSize="10.5">• Intent-to-Pay &amp; Missed PTP</text>
            <text x="666" y="106" fill="#94a3b8" fontSize="10">• Smart Next-Action Rules</text>
          </svg>
        </div>
      </section>

      {/* Interactive OTS Ladder + Scenario Playbooks */}
      <section className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-xl font-extrabold text-white">Interactive OTS Ladder Explorer ({openCount} Open Accounts)</h3>
          <div className="flex gap-2">
            {(['anchor', 'target', 'floor'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setLadderTier(t)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                  ladderTier === t ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {t === 'anchor' ? '1. Anchor' : t === 'target' ? '2. Target' : '3. Hard Floor'}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 bg-slate-950 border border-slate-800 rounded-2xl p-5">
          <div className="lg:col-span-6 space-y-3">
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-[11px] font-mono font-bold">
              {ladderData.badge}
            </span>
            <h4 className="text-lg font-bold text-white">{ladderData.title}</h4>
            <p className="text-xs text-slate-300 leading-relaxed">{ladderData.text}</p>
            <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-xl font-mono text-xs text-emerald-400">
              Total Pool Aggregate: ₹{ladderData.amount.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col justify-center">
            <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wider mb-2">Aarav WhatsApp Framing Example:</p>
            <p className="text-xs text-slate-200 italic font-serif leading-relaxed bg-slate-950 p-3.5 rounded-xl border border-slate-800">
              {ladderData.quote}
            </p>
          </div>
        </div>

        <div className="space-y-3 pt-2">
          <h4 className="text-sm font-bold text-white">Expandable Borrower Scenario Playbooks</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {scenarios.map((sc, idx) => (
              <div
                key={idx}
                onClick={() => setOpenScenario(openScenario === idx ? -1 : idx)}
                className={`bg-slate-950 border rounded-2xl p-4 transition cursor-pointer space-y-2 ${
                  openScenario === idx ? 'border-emerald-500' : 'border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex justify-between items-start">
                  <h5 className="font-bold text-white text-xs">{sc.title}</h5>
                  <span className="text-[10px] font-mono bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded">
                    {sc.tag}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 font-mono">{sc.sample}</p>
                {openScenario === idx && (
                  <p className="text-xs text-slate-300 pt-2 border-t border-slate-800 leading-relaxed">
                    {sc.detail}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
