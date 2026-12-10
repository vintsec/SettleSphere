import React, { useState, useEffect, useRef } from 'react';
import { 
  Shield, CheckCircle2, AlertTriangle, Lock, Unlock, PhoneCall, FileText, 
  UserCheck, AlertOctagon, TrendingDown, RefreshCw, Send, Check, Copy, 
  HelpCircle, Award, Landmark, FileCheck, ExternalLink, Activity, Sparkles, 
  ChevronRight, ArrowRight, XCircle, HeartHandshake, PhoneOff, Mic, MessageSquare, Calculator
} from 'lucide-react';

interface Message {
  id: string;
  role: 'assistant' | 'user' | 'system';
  content: string;
  timestamp: string;
  stage?: string;
  escalated?: boolean;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<'overview' | 'sandbox' | 'audit' | 'matrix' | 'sanction'>('overview');
  
  // Simulator parameters for Tab 1 (ARC Pilot & ROI)
  const [portfolioSize, setPortfolioSize] = useState(1000);
  const [ticketSize, setTicketSize] = useState(85000);
  const [recoveryRate, setRecoveryRate] = useState(8.5);
  const [successFee, setSuccessFee] = useState(18);

  // Calculated ROI metrics
  const poolValue = portfolioSize * ticketSize;
  const grossRecovery = poolValue * (recoveryRate / 100);
  const netArc = grossRecovery * (1 - successFee / 100);
  const agencyRev = grossRecovery * (successFee / 100);

  // Sandbox presets & state
  const [selectedPreset, setSelectedPreset] = useState(0);
  const [channel, setChannel] = useState<'WHATSAPP' | 'VOICE'>('WHATSAPP');
  const [borrowerName, setBorrowerName] = useState('Rajesh Sharma');
  const [principal, setPrincipal] = useState(85000);
  const [bookDues, setBookDues] = useState(128500);
  const [dpdTier, setDpdTier] = useState('180–365 DPD');

  // Negotiation state
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'assistant',
      content: "Namaste. This is Aarav from SettleSphere Resolution Desk, authorized recovery partner for Omkara Assets Reconstruction Pvt. Ltd. Am I speaking with Rajesh Sharma? Please confirm your Year of Birth for verification.",
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      stage: 'verification'
    }
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const [isVerified, setIsVerified] = useState(false);
  const [offerStage, setOfferStage] = useState<'verification' | 'anchor' | 'target' | 'floor' | 'settled' | 'escalated'>('verification');
  const [escalatedCategory, setEscalatedCategory] = useState<string | null>(null);
  const [settledAmount, setSettledAmount] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [auditLogs, setAuditLogs] = useState<any[]>([
    { id: 1, timestamp: new Date().toLocaleTimeString(), event: 'Session initialized. Privacy Lock ACTIVE. RBI 2026 RBC guardrails armed.', type: 'info' }
  ]);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const loadPreset = (index: number) => {
    setSelectedPreset(index);
    if (index === 0) {
      setBorrowerName('Rajesh Sharma');
      setPrincipal(85000);
      setBookDues(128500);
      setDpdTier('210 DPD (Personal Loan)');
    } else if (index === 1) {
      setBorrowerName('Pooja Mehta');
      setPrincipal(140000);
      setBookDues(215000);
      setDpdTier('480 DPD (Credit Card)');
    } else {
      setBorrowerName('Vikram Singh');
      setPrincipal(42000);
      setBookDues(78000);
      setDpdTier('810 DPD (Consumer Durable - Hardship)');
    }
    setMessages([
      {
        id: Date.now().toString(),
        role: 'assistant',
        content: `Namaste. This is Aarav from SettleSphere Resolution Desk for Omkara Assets Reconstruction Pvt. Ltd. Am I speaking with ${borrowerName}? Please confirm your Year of Birth for verification.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        stage: 'verification'
      }
    ]);
    setIsVerified(false);
    setOfferStage('verification');
    setEscalatedCategory(null);
    setSettledAmount(null);
    addAuditLog(`Loaded borrower preset #${index + 1}: ${borrowerName}`, 'info');
  };

  const handleSendMessage = async (textToSend?: string) => {
    const text = textToSend || inputMessage;
    if (!text.trim()) return;

    const userMsg: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    const updatedMessages = [...messages, userMsg];
    setMessages(updatedMessages);
    if (!textToSend) setInputMessage('');
    setLoading(true);

    try {
      const res = await fetch('/api/negotiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: updatedMessages,
          verificationStatus: isVerified,
          offerStage: offerStage,
          borrowerName,
          principal,
          bookDues
        })
      });

      const data = await res.json();
      
      const botMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: data.reply || "Namaste. Let's work together on a respectful resolution.",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        stage: data.newOfferStage,
        escalated: data.escalated
      };

      setMessages(prev => [...prev, botMsg]);
      
      if (data.newVerificationStatus !== undefined) {
        setIsVerified(data.newVerificationStatus);
      }
      if (data.newOfferStage) {
        setOfferStage(data.newOfferStage);
      }
      if (data.escalated) {
        setEscalatedCategory(data.escalationCategory || 'MANUAL_ESCALATION');
        setOfferStage('escalated');
        addAuditLog(`🚨 ESCALATION TRIGGERED: [${data.escalationCategory}]`, 'danger');
      }
      if (data.settledAmount) {
        setSettledAmount(data.settledAmount);
        setOfferStage('settled');
        addAuditLog(`🎉 OTS SETTLEMENT AGREED AT ₹${data.settledAmount.toLocaleString('en-IN')}`, 'success');
      }

      addAuditLog(`Aarav responded (Stage: ${data.newOfferStage}, Verified: ${data.newVerificationStatus ? 'YES' : 'PENDING'})`, 'info');

    } catch (err) {
      console.error(err);
      const fallbackMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: `Namaste ${borrowerName}. Please confirm your verification (Year of Birth) so we can review your One-Time Settlement offer.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages(prev => [...prev, fallbackMsg]);
    } finally {
      setLoading(false);
    }
  };

  const addAuditLog = (event: string, type: 'info' | 'success' | 'danger') => {
    setAuditLogs(prev => [
      { id: Date.now(), timestamp: new Date().toLocaleTimeString(), event, type },
      ...prev
    ]);
  };

  // Quick preset test actions
  const testScenarios = [
    { label: "1. Verify Identity (1988)", text: "Yes, I am Rajesh Sharma, born in 1988." },
    { label: "2. Third-Party Check", text: "Hello, I am a family member. Who is calling?" },
    { label: "3. Inability to pay 85k", text: "₹85,000 is too high for me right now. Can we lower it?" },
    { label: "4. Push for Hard Floor", text: "Still too high. I can only manage around 55k maximum." },
    { label: "5. Medical Emergency", text: "I cannot pay anything right now because I was recently hospitalized for surgery." },
    { label: "6. Dispute Loan", text: "I already cleared this loan last month! This is harassment." },
    { label: "7. Severe Distress", text: "I am feeling extremely depressed and hopeless about this debt." }
  ];

  return (
    <div className="bg-slate-50 text-slate-900 min-h-screen flex flex-col font-sans selection:bg-emerald-500 selection:text-white">
      
      {/* Top Enterprise Navigation Bar */}
      <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-40 shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between py-3 gap-3">
            {/* Brand & Regulatory Badge */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-lg shadow-emerald-950/50">
                  <Shield className="w-6 h-6 text-white" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-lg tracking-tight">SettleSphere<span className="text-emerald-400">AI</span></span>
                    <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                      RBI 2026 RBC Aligned
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">Autonomous 180+ DPD Retail OTS Resolution Engine for Indian ARCs</p>
                </div>
              </div>
            </div>

            {/* Navigation Tabs */}
            <nav className="flex items-center bg-slate-800/90 p-1 rounded-xl border border-slate-700/80 overflow-x-auto gap-1">
              <button
                onClick={() => setActiveTab('overview')}
                className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                  activeTab === 'overview' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-300 hover:text-white'
                }`}
              >
                1. ARC Pilot Overview & ROI
              </button>
              <button
                onClick={() => setActiveTab('sandbox')}
                className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                  activeTab === 'sandbox' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-300 hover:text-white'
                }`}
              >
                2. Live Agent Sandbox
              </button>
              <button
                onClick={() => setActiveTab('matrix')}
                className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                  activeTab === 'matrix' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-300 hover:text-white'
                }`}
              >
                Offer Matrix
              </button>
              <button
                onClick={() => setActiveTab('audit')}
                className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap flex items-center gap-1.5 ${
                  activeTab === 'audit' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-300 hover:text-white'
                }`}
              >
                <span>3. RBI Audit Trail</span>
                <span className="px-1.5 py-0.5 text-[10px] font-mono bg-slate-700 text-emerald-300 rounded-full">{auditLogs.length}</span>
              </button>
              <button
                onClick={() => setActiveTab('sanction')}
                className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                  activeTab === 'sanction' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-300 hover:text-white'
                }`}
              >
                OTS Sanction Letter
              </button>
            </nav>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">

        {/* =================================================================== */}
        {/* TAB 1: ARC PILOT OVERVIEW & ROI SIMULATOR                           */}
        {/* =================================================================== */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Hero Banner */}
            <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-xl border border-slate-700 relative overflow-hidden">
              <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-8 space-y-4">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-xs font-semibold">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                    Service-as-Software Wedge • Zero IT Integration Required
                  </div>
                  <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-tight">
                    Turn Dormant 180+ DPD Retail Write-Offs into Instant Cash Recovery.
                  </h1>
                  <p className="text-slate-300 text-sm sm:text-base max-w-2xl leading-relaxed">
                    Give us your hardest 1,000 written-off retail accounts via encrypted CSV/SFTP. Our deterministic pricing engine and IIBF-DRA supervised WhatsApp & Voice AI agents negotiate compliant One-Time Settlements (OTS) on a <strong className="text-white">pure contingency success-fee basis</strong>.
                  </p>
                  <div className="flex flex-wrap gap-3 pt-2">
                    <button
                      onClick={() => setActiveTab('sandbox')}
                      className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm shadow-lg shadow-emerald-950/40 transition flex items-center gap-2"
                    >
                      <span>Launch Live AI Agent Sandbox</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setActiveTab('audit')}
                      className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm border border-slate-600 transition"
                    >
                      Inspect RBI Audit Logs
                    </button>
                  </div>
                </div>

                {/* Pilot Deal Terms Card */}
                <div className="lg:col-span-4 bg-slate-800/80 backdrop-blur border border-slate-700 rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-700 pb-2.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">Standard ARC Pilot Structure</span>
                    <span className="text-xs font-mono text-slate-400">60-Day Sprint</span>
                  </div>
                  <ul className="space-y-2.5 text-xs sm:text-sm text-slate-200">
                    <li className="flex items-start gap-2.5">
                      <span className="text-emerald-400 font-bold">✓</span>
                      <span><strong>Batch Size:</strong> 1,000 written-off accounts (180+ DPD Personal Loans / Credit Cards)</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="text-emerald-400 font-bold">✓</span>
                      <span><strong>Upfront Cost:</strong> ₹0 Setup • Simple SFTP / Encrypted CSV Drop</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="text-emerald-400 font-bold">✓</span>
                      <span><strong>Commercials:</strong> 15%–20% Contingency Fee strictly on realized cash</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="text-emerald-400 font-bold">✓</span>
                      <span><strong>Compliance Shield:</strong> Hard-coded 8 AM–7 PM IST windows, GRO footer & life-event halts</span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            {/* 4 Pillars Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
                <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold mb-3">01</div>
                <h3 className="font-bold text-slate-900 text-sm mb-1">Deterministic Offer Matrix</h3>
                <p className="text-xs text-slate-600 leading-relaxed">LLMs never compute discounts. Backend code enforces Anchor, Target, and Hard Floor limits by DPD vintage.</p>
              </div>
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
                <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold mb-3">02</div>
                <h3 className="font-bold text-slate-900 text-sm mb-1">RBI 2026 RBC Guardrails</h3>
                <p className="text-xs text-slate-600 leading-relaxed">Automated 08:00–19:00 IST gates, mandatory GRO contact footers, call recording disclosures & zero-coercion filters.</p>
              </div>
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
                <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center font-bold mb-3">03</div>
                <h3 className="font-bold text-slate-900 text-sm mb-1">Semantic Kill-Switches</h3>
                <p className="text-xs text-slate-600 leading-relaxed">Instant conversation freeze and human escalation on medical hospitalization, bereavement, fraud, or prior-payment disputes.</p>
              </div>
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
                <div className="w-9 h-9 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center font-bold mb-3">04</div>
                <h3 className="font-bold text-slate-900 text-sm mb-1">Instant OTS & UPI Closure</h3>
                <p className="text-xs text-slate-600 leading-relaxed">Auto-generates ARC-letterhead settlement letters and Razorpay/UPI links inside WhatsApp at peak borrower intent.</p>
              </div>
            </div>

            {/* Interactive ROI & Unit Economics Simulator */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-5 border-b border-slate-100">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">ARC Portfolio Recovery & Unit Economics Simulator</h2>
                  <p className="text-xs text-slate-500">Model expected cash recovery and cost arbitrage on a dormant 180+ DPD retail pool</p>
                </div>
                <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                  AI Outreach Cost: ~₹22 / account / month
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-6">
                {/* Sliders */}
                <div className="lg:col-span-6 space-y-5">
                  <div>
                    <div className="flex justify-between text-xs font-semibold mb-1.5">
                      <span className="text-slate-700">Pilot Portfolio Size (Written-Off Accounts)</span>
                      <span className="font-mono text-emerald-700 font-bold">{portfolioSize.toLocaleString()} Accounts</span>
                    </div>
                    <input 
                      type="range" 
                      min="500" 
                      max="25000" 
                      step="500" 
                      value={portfolioSize} 
                      onChange={(e) => setPortfolioSize(Number(e.target.value))} 
                      className="w-full accent-emerald-600 cursor-pointer" 
                    />
                    <div className="flex justify-between text-[10px] text-slate-400 mt-1"><span>500</span><span>10,000</span><span>25,000</span></div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-semibold mb-1.5">
                      <span className="text-slate-700">Average Principal Ticket Size (₹)</span>
                      <span className="font-mono text-emerald-700 font-bold">₹{ticketSize.toLocaleString('en-IN')}</span>
                    </div>
                    <input 
                      type="range" 
                      min="25000" 
                      max="300000" 
                      step="5000" 
                      value={ticketSize} 
                      onChange={(e) => setTicketSize(Number(e.target.value))} 
                      className="w-full accent-emerald-600 cursor-pointer" 
                    />
                    <div className="flex justify-between text-[10px] text-slate-400 mt-1"><span>₹25,000</span><span>₹1,50,000</span><span>₹3,00,000</span></div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-semibold mb-1.5">
                      <span className="text-slate-700">Expected Pool Cash Recovery Rate (%)</span>
                      <span className="font-mono text-emerald-700 font-bold">{recoveryRate}%</span>
                    </div>
                    <input 
                      type="range" 
                      min="3" 
                      max="20" 
                      step="0.5" 
                      value={recoveryRate} 
                      onChange={(e) => setRecoveryRate(Number(e.target.value))} 
                      className="w-full accent-emerald-600 cursor-pointer" 
                    />
                    <div className="flex justify-between text-[10px] text-slate-400 mt-1"><span>3% (Conservative)</span><span>10% (Base)</span><span>20% (Fresh 180 DPD)</span></div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-semibold mb-1.5">
                      <span className="text-slate-700">Contingency Success Fee (%)</span>
                      <span className="font-mono text-emerald-700 font-bold">{successFee}%</span>
                    </div>
                    <input 
                      type="range" 
                      min="10" 
                      max="25" 
                      step="1" 
                      value={successFee} 
                      onChange={(e) => setSuccessFee(Number(e.target.value))} 
                      className="w-full accent-emerald-600 cursor-pointer" 
                    />
                    <div className="flex justify-between text-[10px] text-slate-400 mt-1"><span>10%</span><span>18%</span><span>25%</span></div>
                  </div>
                </div>

                {/* Output Metrics */}
                <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                    <p className="text-xs text-slate-500 font-medium">Total Pool Principal Face Value</p>
                    <p className="text-xl sm:text-2xl font-extrabold text-slate-900 font-mono mt-1">
                      ₹{poolValue.toLocaleString('en-IN')}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1">100% written-off retail book</p>
                  </div>

                  <div className="bg-emerald-50/80 rounded-xl p-4 border border-emerald-200">
                    <p className="text-xs text-emerald-800 font-semibold">Gross Cash Recovered</p>
                    <p className="text-xl sm:text-2xl font-extrabold text-emerald-700 font-mono mt-1">
                      ₹{Math.round(grossRecovery).toLocaleString('en-IN')}
                    </p>
                    <p className="text-[11px] text-emerald-600 mt-1">Realized via UPI / OTS links</p>
                  </div>

                  <div className="bg-slate-900 text-white rounded-xl p-4 border border-slate-800">
                    <p className="text-xs text-slate-300 font-medium">Net Cash to ARC (Post-Fee)</p>
                    <p className="text-xl sm:text-2xl font-extrabold text-white font-mono mt-1">
                      ₹{Math.round(netArc).toLocaleString('en-IN')}
                    </p>
                    <p className="text-[11px] text-emerald-400 mt-1">Zero upfront capex or IT spend</p>
                  </div>

                  <div className="bg-blue-50/70 rounded-xl p-4 border border-blue-200">
                    <p className="text-xs text-blue-900 font-semibold">Agency Gross Revenue & Margin</p>
                    <p className="text-xl sm:text-2xl font-extrabold text-blue-700 font-mono mt-1">
                      ₹{Math.round(agencyRev).toLocaleString('en-IN')}
                    </p>
                    <p className="text-[11px] text-blue-600 mt-1">~98.3% Gross Margin (AI Ops)</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* TAB 2: LIVE AI SETTLEMENT AGENT SANDBOX                             -->
        {/* =================================================================== */}
        {activeTab === 'sandbox' && (
          <div className="space-y-5">
            {/* Top Control Strip: Preset Selector & Channel Switcher */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 mr-1">Borrower Preset:</span>
                <button
                  onClick={() => loadPreset(0)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${selectedPreset === 0 ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
                >
                  #1: Personal Loan (210 DPD • ₹85k)
                </button>
                <button
                  onClick={() => loadPreset(1)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${selectedPreset === 1 ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
                >
                  #2: Credit Card (480 DPD • ₹1.4L)
                </button>
                <button
                  onClick={() => loadPreset(2)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${selectedPreset === 2 ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
                >
                  #3: Consumer Loan (810 DPD • ₹42k)
                </button>
              </div>

              <div className="flex items-center gap-2 self-start lg:self-auto">
                <span className="text-xs font-semibold text-slate-500">Channel:</span>
                <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
                  <button
                    onClick={() => setChannel('WHATSAPP')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${channel === 'WHATSAPP' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    WhatsApp Business
                  </button>
                  <button
                    onClick={() => setChannel('VOICE')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${channel === 'VOICE' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
                  >
                    <Mic className="w-3.5 h-3.5" />
                    AI Voice Call
                  </button>
                </div>
                <button
                  onClick={() => loadPreset(selectedPreset)}
                  title="Reset Conversation"
                  className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Main 3-Column Sandbox Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">

              {/* LEFT COLUMN (4 cols): Deterministic Pricing Engine & Parameters */}
              <div className="lg:col-span-4 space-y-4">
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">Deterministic Offer Matrix</h3>
                      <p className="text-[11px] text-slate-500">Backend-enforced bounds (LLM cannot alter)</p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-mono font-bold bg-blue-50 text-blue-700 border border-blue-200">
                      {dpdTier}
                    </span>
                  </div>

                  {/* Editable Borrower Parameters */}
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block text-slate-500 font-medium mb-1">Principal (₹)</label>
                      <input 
                        type="number" 
                        value={principal} 
                        onChange={(e) => setPrincipal(Number(e.target.value))} 
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono font-semibold text-slate-900 focus:outline-none focus:border-emerald-500" 
                      />
                    </div>
                    <div>
                      <label className="block text-slate-500 font-medium mb-1">Total Book Dues (₹)</label>
                      <input 
                        type="number" 
                        value={bookDues} 
                        onChange={(e) => setBookDues(Number(e.target.value))} 
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono font-semibold text-slate-900 focus:outline-none focus:border-emerald-500" 
                      />
                    </div>
                  </div>

                  {/* Calculated Offer Tiers */}
                  <div className="space-y-2.5 pt-2">
                    <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-slate-400 block">Anchor Offer (100% Interest Waiver)</span>
                        <span className="font-mono font-bold text-slate-900 text-sm">₹{principal.toLocaleString('en-IN')}</span>
                      </div>
                      <span className="text-[11px] font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded">Saves ₹{(bookDues - principal).toLocaleString('en-IN')}</span>
                    </div>

                    <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-slate-400 block">Target Counter-Offer (20% Off Principal)</span>
                        <span className="font-mono font-bold text-teal-700 text-sm">₹{Math.round(principal * 0.8).toLocaleString('en-IN')}</span>
                      </div>
                      <span className="text-[11px] font-medium text-teal-600 bg-teal-50 px-2 py-0.5 rounded">Or 3 EMIs</span>
                    </div>

                    <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-slate-400 block">Hard Floor Minimum (Walk-Away)</span>
                        <span className="font-mono font-bold text-amber-700 text-sm">₹{Math.round(principal * 0.65).toLocaleString('en-IN')}</span>
                      </div>
                      <span className="text-[11px] font-medium text-amber-600 bg-amber-50 px-2 py-0.5 rounded">65% Waiver</span>
                    </div>
                  </div>

                  {/* Verification Status */}
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-xs text-slate-600 font-medium">Privacy Lock Verification:</span>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${isVerified ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                      {isVerified ? 'Verified (YOB 1988)' : 'Locked (Pending YOB)'}
                    </span>
                  </div>
                </div>

                {/* Quick Test Scenarios Card */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
                  <h4 className="text-xs uppercase tracking-wider font-bold text-slate-500 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                    Borrower Objection Test Pills
                  </h4>
                  <div className="space-y-1.5">
                    {testScenarios.map((scen, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleSendMessage(scen.text)}
                        className="w-full text-left text-xs bg-slate-50 hover:bg-emerald-50 text-slate-700 hover:text-emerald-900 p-2.5 rounded-xl border border-slate-200 hover:border-emerald-200 transition flex items-center justify-between group"
                      >
                        <span>{scen.label}</span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-600 transition" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* RIGHT 2 COLUMNS (8 cols): WhatsApp / Voice Chat Container */}
              <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col overflow-hidden h-[680px]">
                
                {/* Chat Top Bar */}
                <div className="bg-slate-900 text-white p-4 flex items-center justify-between border-b border-slate-800">
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <div className="w-10 h-10 rounded-full bg-emerald-500 text-slate-950 font-bold flex items-center justify-center text-sm shadow">
                        AR
                      </div>
                      <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-400 rounded-full border-2 border-slate-900"></span>
                    </div>
                    <div>
                      <h3 className="font-bold text-sm">Aarav • SettleSphere AI Negotiator</h3>
                      <p className="text-[11px] text-slate-400">
                        {channel === 'WHATSAPP' ? 'WhatsApp Business Verified API • End-to-End Encrypted' : 'Live AI Voice Stream (IIBF-DRA Supervised)'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {escalatedCategory ? (
                      <span className="px-3 py-1 rounded-full text-xs font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/30 flex items-center gap-1.5 animate-pulse">
                        <AlertOctagon className="w-3.5 h-3.5" />
                        Escalated: {escalatedCategory}
                      </span>
                    ) : settledAmount ? (
                      <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Settled: ₹{settledAmount.toLocaleString('en-IN')}
                      </span>
                    ) : (
                      <span className="px-3 py-1 rounded-full text-xs font-mono font-semibold bg-slate-800 text-slate-300 border border-slate-700">
                        Stage: {offerStage.toUpperCase()}
                      </span>
                    )}
                  </div>
                </div>

                {/* Voice Call Active Simulation Banner if Voice Channel is selected */}
                {channel === 'VOICE' && (
                  <div className="bg-slate-900/95 text-white px-4 py-3 border-b border-slate-800 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="relative flex items-center justify-center w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-400">
                        <div className="absolute w-12 h-12 rounded-full border border-emerald-500/40 voice-ring"></div>
                        <Mic className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-emerald-400">Live Voice Call Active (02:45)</p>
                        <p className="text-[11px] text-slate-400">Real-time speech-to-text transcription feed with sentiment analyzer</p>
                      </div>
                    </div>
                    <span className="text-[11px] font-mono bg-slate-800 px-2.5 py-1 rounded text-slate-300 border border-slate-700">
                      Codec: Opus / 16kHz
                    </span>
                  </div>
                )}

                {/* Chat Messages Area */}
                <div className={`flex-1 overflow-y-auto p-4 space-y-4 ${channel === 'WHATSAPP' ? 'whatsapp-bg' : 'bg-slate-950 text-slate-100'}`}>
                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                    >
                      <div className="flex items-center gap-2 mb-1 text-[11px] text-slate-500">
                        <span>{msg.role === 'user' ? borrowerName : 'Aarav (SettleSphere)'}</span>
                        <span>•</span>
                        <span>{msg.timestamp}</span>
                      </div>
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
                          msg.role === 'user'
                            ? 'bg-emerald-600 text-white rounded-tr-none'
                            : channel === 'WHATSAPP'
                              ? 'bg-white text-slate-900 border border-slate-200 rounded-tl-none'
                              : 'bg-slate-800 text-slate-100 border border-slate-700 rounded-tl-none'
                        }`}
                      >
                        {msg.content}
                      </div>
                    </div>
                  ))}
                  {loading && (
                    <div className="flex items-center gap-2 text-slate-500 text-xs italic bg-white/80 p-3 rounded-xl w-fit shadow-sm">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                      Aarav is evaluating RBI 2026 RBC guardrails & compliance filters...
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Chat Input Bar */}
                <div className="p-4 bg-white border-t border-slate-200">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSendMessage();
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={inputMessage}
                      onChange={(e) => setInputMessage(e.target.value)}
                      placeholder={`Reply as ${borrowerName} (e.g. 'Can we do 68,000?') ...`}
                      className="flex-1 bg-slate-100 border border-slate-300 rounded-xl px-4 py-3 text-sm text-slate-900 focus:outline-none focus:border-emerald-600 transition"
                      disabled={loading}
                    />
                    <button
                      type="submit"
                      disabled={loading || !inputMessage.trim()}
                      className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white p-3 rounded-xl transition flex items-center justify-center shadow-md"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                  <div className="flex items-center justify-between mt-2 text-[11px] text-slate-400 px-1">
                    <span>RBI 2026 Fair Practices Code • GRO Footer Attached</span>
                    <span>Encrypted ARC Session</span>
                  </div>
                </div>

              </div>
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* TAB 3: RBI AUDIT TRAIL                                              -->
        {/* =================================================================== */}
        {activeTab === 'audit' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">RBI 2026 Responsible Business Conduct Audit Trail</h2>
                  <p className="text-sm text-slate-500">Immutable ledger of AI negotiation events, privacy lock checks, and compliance triggers.</p>
                </div>
                <button
                  onClick={() => setAuditLogs([])}
                  className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-2 rounded-xl transition font-semibold"
                >
                  Clear Logs
                </button>
              </div>

              <div className="space-y-2 font-mono text-xs">
                {auditLogs.map((log) => (
                  <div key={log.id} className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="text-slate-400">{log.timestamp}</span>
                      <span className={log.type === 'danger' ? 'text-rose-600 font-bold' : log.type === 'success' ? 'text-emerald-700 font-bold' : 'text-slate-800'}>
                        {log.event}
                      </span>
                    </div>
                    <span className="text-[10px] bg-white text-slate-600 px-2.5 py-1 rounded border border-slate-200 font-bold">
                      {log.type.toUpperCase()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* OFFER MATRIX TAB                                                    -->
        {/* =================================================================== */}
        {activeTab === 'matrix' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
              <h2 className="text-xl font-bold text-slate-900 mb-2">Deterministic OTS Pricing Matrix</h2>
              <p className="text-sm text-slate-500 mb-6">Detailed breakdown of approved discount thresholds for Rajesh Sharma (ACC-9842).</p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5">
                  <span className="text-xs uppercase font-bold text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-full">Step 1 (Opening)</span>
                  <h3 className="font-bold text-slate-900 text-base mt-3 mb-1">Anchor Offer</h3>
                  <div className="text-2xl font-bold text-emerald-700 font-mono mb-2">₹85,000</div>
                  <p className="text-xs text-slate-600 mb-4">100% interest & penalty waiver. Saves ₹43,500 off total book dues.</p>
                  <button
                    onClick={() => { setSettledAmount(85000); setOfferStage('settled'); setActiveTab('sanction'); }}
                    className="w-full bg-emerald-600 hover:bg-emerald-500 text-white py-2.5 rounded-xl font-semibold text-xs transition"
                  >
                    Select & Issue Sanction Letter
                  </button>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5">
                  <span className="text-xs uppercase font-bold text-teal-700 bg-teal-100 px-2.5 py-1 rounded-full">Step 2 (Target)</span>
                  <h3 className="font-bold text-slate-900 text-base mt-3 mb-1">Target Counter</h3>
                  <div className="text-2xl font-bold text-teal-700 font-mono mb-2">₹68,000</div>
                  <p className="text-xs text-slate-600 mb-4">Unlocked after refusal. Saves ₹60,500 or 3 monthly EMIs.</p>
                  <button
                    onClick={() => { setSettledAmount(68000); setOfferStage('settled'); setActiveTab('sanction'); }}
                    className="w-full bg-teal-600 hover:bg-teal-500 text-white py-2.5 rounded-xl font-semibold text-xs transition"
                  >
                    Select & Issue Sanction Letter
                  </button>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5">
                  <span className="text-xs uppercase font-bold text-amber-700 bg-amber-100 px-2.5 py-1 rounded-full">Step 3 (Floor)</span>
                  <h3 className="font-bold text-slate-900 text-base mt-3 mb-1">Hard Floor</h3>
                  <div className="text-2xl font-bold text-amber-700 font-mono mb-2">₹55,250</div>
                  <p className="text-xs text-slate-600 mb-4">Absolute walk-away minimum. Requires committee approval.</p>
                  <button
                    onClick={() => { setSettledAmount(55250); setOfferStage('settled'); setActiveTab('sanction'); }}
                    className="w-full bg-amber-600 hover:bg-amber-500 text-white py-2.5 rounded-xl font-semibold text-xs transition"
                  >
                    Select & Issue Sanction Letter
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* OTS SANCTION LETTER TAB                                             -->
        {/* =================================================================== */}
        {activeTab === 'sanction' && (
          <div className="max-w-3xl mx-auto space-y-6">
            <div className="bg-white text-slate-900 rounded-2xl p-8 shadow-xl border border-slate-200">
              <div className="border-b border-slate-200 pb-6 mb-6 flex justify-between items-start">
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900">OMKARA ASSETS RECONSTRUCTION PVT. LTD.</h2>
                  <p className="text-xs text-slate-500 mt-1">SettleSphere Resolution Desk • Empaneled Recovery Partner</p>
                  <p className="text-[11px] text-slate-400">Ref: ACC-9842 | Date: {new Date().toLocaleDateString()}</p>
                </div>
                <span className="bg-emerald-100 text-emerald-800 text-xs px-3 py-1 rounded-full font-bold">
                  OTS SANCTION LETTER
                </span>
              </div>

              <div className="space-y-4 text-sm mb-6">
                <p>To,</p>
                <p className="font-semibold text-slate-900">{borrowerName}<br />Account Reference: ACC-9842 (FinTrust Personal Loan)</p>
                
                <p className="text-slate-700 leading-relaxed">
                  Dear Borrower, <br />
                  With reference to your ongoing discussions with SettleSphere Resolution Desk, we are pleased to offer you a One-Time Settlement (OTS) for your written-off retail loan account under RBI Fair Practices guidelines.
                </p>

                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Total Book Dues:</span>
                    <span className="line-through font-mono">₹{bookDues.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Principal Outstanding:</span>
                    <span className="font-mono">₹{principal.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-2 font-bold text-emerald-700">
                    <span>Approved Settlement Amount:</span>
                    <span className="font-mono text-lg">₹{settledAmount ? settledAmount.toLocaleString('en-IN') : '68,000'}</span>
                  </div>
                </div>

                <p className="text-xs text-slate-500">
                  * Validity: This settlement offer is valid for 7 working days from issuance upon remittance of the agreed sum. Upon receipt, your account status will be updated to "Settled" with credit bureaus.
                </p>
              </div>

              <div className="border-t border-slate-200 pt-4 mb-6 text-xs text-slate-500">
                <p className="font-semibold text-slate-700 mb-1">Grievance Redressal Officer (GRO):</p>
                <p>Mr. V. Kulkarni | Email: <a href="mailto:gro@omkaraarc-demo.in" className="text-emerald-600 underline">gro@omkaraarc-demo.in</a></p>
              </div>

              <div className="flex items-center gap-4">
                <button
                  onClick={() => alert("Simulating UPI / NetBanking payment gateway for OTS... Payment Successful!")}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-medium py-3 rounded-xl text-sm transition shadow-md text-center"
                >
                  Pay ₹{settledAmount ? settledAmount.toLocaleString('en-IN') : '68,000'} Now (UPI / NetBanking)
                </button>
                <button
                  onClick={() => window.print()}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-medium py-3 px-6 rounded-xl text-sm transition"
                >
                  Download PDF
                </button>
              </div>
            </div>
          </div>
        )}

      </main>

      {/* Footer */}
      <footer className="bg-slate-900 border-t border-slate-800 py-4 px-6 text-center text-xs text-slate-400 mt-auto">
        SettleSphere Resolution Desk • Empaneled Recovery Partner for Omkara Assets Reconstruction Pvt. Ltd. All rights reserved. RBI Fair Practices Code 2026 Compliant.
      </footer>
    </div>
  );
}
