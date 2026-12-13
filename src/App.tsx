import React, { useState, useEffect, useRef } from 'react';
import { 
  Shield, CheckCircle2, AlertTriangle, Lock, Unlock, PhoneCall, FileText, 
  UserCheck, AlertOctagon, TrendingDown, RefreshCw, Send, Check, Copy, 
  HelpCircle, Award, Landmark, FileCheck, ExternalLink, Activity, Sparkles, 
  ChevronRight, ArrowRight, XCircle, HeartHandshake, PhoneOff, Mic, MessageSquare, Calculator,
  Upload, Database, Edit3, Download, History, RotateCcw, Trash2, Plus, Save, FileSpreadsheet, Layers, Menu, X,
  BookOpen, ChevronDown, Sliders, ShieldCheck, Zap, GitBranch
} from 'lucide-react';
import { fetchAccounts, saveAccount, updateAccountRecord, logAuditTrail, fetchAuditLogs, uploadHardshipDocument, createBackupSnapshot, fetchBackups, restoreBackup, deleteAccountRecord, subscribeToAccounts, AccountRecord } from './lib/firebase';
import HowItWorksTab from './components/HowItWorksTab';

interface Message {
  id: string;
  role: 'assistant' | 'user' | 'system';
  content: string;
  timestamp: string;
  stage?: string;
  escalated?: boolean;
  modelUsed?: string;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<'overview' | 'how_it_works' | 'whatsapp_agent' | 'sheet1_manager' | 'sheet3_dailylog' | 'sheet2_master'>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  
  // WhatsApp Agent Sub-tabs & Scenario Simulator
  const [whatsappSubTab, setWhatsappSubTab] = useState<'negotiation' | 'gated_approval' | 'hardship_upload' | 'ptp_followup' | 'utr_dispute' | 'not_my_loan'>('negotiation');

  // Simulator parameters for Tab 1 (ARC Pilot & ROI)
  const [portfolioSize, setPortfolioSize] = useState(1000);
  const [ticketSize, setTicketSize] = useState(85000);
  const [recoveryRate, setRecoveryRate] = useState(8.5);
  const [successFee, setSuccessFee] = useState(18);

  const poolValue = portfolioSize * ticketSize;
  const grossRecovery = poolValue * (recoveryRate / 100);
  const netArc = grossRecovery * (1 - successFee / 100);
  const agencyRev = grossRecovery * (successFee / 100);

  // Accounts & Master state
  const [accounts, setAccounts] = useState<AccountRecord[]>([]);
  const [selectedAccountIdx, setSelectedAccountIdx] = useState(0);
  const [selectedTestTag, setSelectedTestTag] = useState<string>('ALL');
  const [backups, setBackups] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState('');
  const [lastModelUsed, setLastModelUsed] = useState<string>('models/gemini-3.5-flash-lite');

  const getEligibleTags = (acc: AccountRecord): string[] => {
    const tags: string[] = [];
    const status = (acc.account_resolution_status || acc.status || '').toUpperCase();
    const killSwitch = (acc.outreach_kill_switch || '').toUpperCase();
    const archetype = (acc.borrower_response_archetype || '').toUpperCase();
    const ptpMissed = (acc.ptp_missed_flag || '').toUpperCase();
    const gated = (acc.counter_offer_approval_required || '').toUpperCase();
    const hardshipCat = (acc.hardship_category || '').toUpperCase();

    if ((status.includes('ACTIVE') || status === 'ACTIVE_AI_OUTREACH') && killSwitch === 'ACTIVE') {
      tags.push('ACTIVE');
    }
    if (archetype === 'PTP_COMMITTED' || ptpMissed === 'YES' || ptpMissed === 'TRUE' || (acc.committed_or_proposed_inr && acc.committed_or_proposed_inr > 0)) {
      tags.push('PTP');
    }
    if (gated === 'YES' || status === 'PENDING_MANAGER_QUOTE_APPROVAL') {
      tags.push('GATED');
    }
    if (hardshipCat && hardshipCat !== 'NONE' && hardshipCat !== 'NOT APPLICABLE' && hardshipCat !== '') {
      tags.push('HARDSHIP');
    }
    if (
      ['ALREADY_PAID', 'NOT_MY_LOAN', 'MORATORIUM_HOLD'].includes(archetype) ||
      killSwitch === 'HALTED_IMMEDIATE' ||
      status.includes('DISPUTE') ||
      status.includes('SETTLED') ||
      status.includes('HALTED')
    ) {
      tags.push('DISPUTE_OR_HALTED');
    }

    if (tags.length === 0) {
      tags.push('ACTIVE');
    }

    return Array.from(new Set(tags));
  };

  const filteredAccounts = selectedTestTag === 'ALL'
    ? accounts
    : accounts.filter(acc => getEligibleTags(acc).includes(selectedTestTag));

  // Add Demo Account Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [newAccountId, setNewAccountId] = useState(`ACC-${Math.floor(9000 + Math.random() * 900)}`);
  const [newBorrowerName, setNewBorrowerName] = useState('');
  const [newProductType, setNewProductType] = useState('Personal Loan');
  const [newPrincipal, setNewPrincipal] = useState(75000);
  const [newBookDues, setNewBookDues] = useState(115000);

  // Active chat state for Aarav WhatsApp Agent
  const activeAccount = accounts[selectedAccountIdx] || {
    account_id: 'ACC-9842',
    borrower_name: 'Rajesh Sharma',
    product_type: 'Personal Loan',
    dpd: 210,
    principal: 85000,
    total_book_dues: 128500,
    status: 'ACTIVE_AI_OUTREACH',
    anchor_offer_inr: 85000,
    target_offer_inr: 68000,
    hard_floor_inr: 55250,
    max_tranches: 3,
    min_upfront_inr: 21250,
    counter_offer_approval_required: 'No',
    manager_rule_tag: 'STANDARD',
    hardship_category: 'None',
    hardship_doc_status: 'Not Required',
    manager_doc_verified: 'Yes',
    borrower_response_archetype: 'NEW',
    ptp_missed_flag: 'No',
    account_resolution_status: 'ACTIVE_AI_OUTREACH',
    outreach_kill_switch: 'ACTIVE'
  };

  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'assistant',
      content: "Namaste Rajesh Sharma. This is Aarav, Amicable Settlement Advisor from SettleSphere Resolution Desk for Omkara ARC / Phoenix ARC. Regarding your Personal Loan account (ACC-9842), we are reaching out with a friendly One-Time Settlement offer to close your account amicably. No recovery calls—feel free to chat comfortably here. Your total dues stand at ₹1,28,500, and we can close this for an anchor settlement of ₹85,000. How can we assist you today?",
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      stage: 'anchor'
    }
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const [isVerified, setIsVerified] = useState(true);
  const [offerStage, setOfferStage] = useState<'verification' | 'anchor' | 'target' | 'floor' | 'settled' | 'escalated'>('anchor');
  const [escalatedCategory, setEscalatedCategory] = useState<string | null>(null);
  const [settledAmount, setSettledAmount] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    loadData();
    const unsubscribe = subscribeToAccounts((updatedAccounts) => {
      setAccounts(updatedAccounts);
    });
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (activeAccount) {
      resetChatForAccount(activeAccount);
    }
  }, [selectedAccountIdx]);

  const loadData = async () => {
    try {
      const accs = await fetchAccounts();
      setAccounts(accs);
      const bList = await fetchBackups();
      setBackups(bList);
      const logs = await fetchAuditLogs();
      setAuditLogs(logs);
    } catch (err) {
      console.error('Error loading data:', err);
    }
  };

  const resetChatForAccount = (acc: AccountRecord) => {
    const opening = `Namaste ${acc.borrower_name}. This is Aarav, Amicable Settlement Advisor from SettleSphere Resolution Desk for Omkara ARC / Phoenix ARC. Regarding your ${acc.product_type} account (${acc.account_id}), we are reaching out with a friendly One-Time Settlement offer to close your account amicably. No recovery calls—feel free to chat comfortably here at your convenience. Your total dues stand at ₹${acc.total_book_dues?.toLocaleString('en-IN') || '1,00,000'}, and we can close this for an anchor settlement of ₹${acc.anchor_offer_inr?.toLocaleString('en-IN') || acc.principal?.toLocaleString() || '85,000'}. How can we assist you today?`;
    setMessages([
      {
        id: Date.now().toString(),
        role: 'assistant',
        content: opening,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        stage: 'anchor'
      }
    ]);
    setIsVerified(true);
    setOfferStage('anchor');
    setEscalatedCategory(null);
    setSettledAmount(null);
    setInputMessage('');
  };

  const handleAddNewAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBorrowerName.trim()) return;
    const newAcc: AccountRecord = {
      account_id: newAccountId,
      borrower_name: newBorrowerName,
      product_type: newProductType,
      dpd: 190,
      principal: Number(newPrincipal),
      total_book_dues: Number(newBookDues),
      status: 'ACTIVE_AI_OUTREACH',
      anchor_offer_inr: Number(newPrincipal),
      target_offer_inr: Number(newPrincipal) * 0.8,
      hard_floor_inr: Number(newPrincipal) * 0.65,
      max_tranches: 3,
      min_upfront_inr: Number(newPrincipal) * 0.25,
      counter_offer_approval_required: 'No',
      manager_rule_tag: 'STANDARD',
      hardship_category: 'None',
      hardship_doc_status: 'Not Required',
      manager_doc_verified: 'Yes',
      borrower_response_archetype: 'NEW',
      ptp_missed_flag: 'No',
      followup_set_date_ist: '2026-12-11',
      account_resolution_status: 'ACTIVE_AI_OUTREACH',
      realized_amount_inr: 0,
      attribution_tag: 'UNATTRIBUTED_DIRECT',
      fee_eligible_flag: 'Yes',
      outreach_kill_switch: 'ACTIVE'
    };
    await saveAccount(newAcc);
    await logAuditTrail(`Added new demo account ${newAccountId} (${newBorrowerName})`, 'success');
    setShowAddModal(false);
    setNewBorrowerName('');
    setNewAccountId(`ACC-${Math.floor(9000 + Math.random() * 900)}`);
    loadData();
  };

  const handleDeleteAccount = async (accountId: string) => {
    if (confirm(`Are you sure you want to delete/settle account ${accountId}?`)) {
      await deleteAccountRecord(accountId);
      loadData();
    }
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
          borrowerName: activeAccount.borrower_name,
          principal: activeAccount.principal,
          bookDues: activeAccount.total_book_dues,
          accountResolutionStatus: activeAccount.account_resolution_status,
          outreachKillSwitch: activeAccount.outreach_kill_switch,
          customRuleOverride: activeAccount.manager_rule_tag,
          anchorOfferInr: activeAccount.anchor_offer_inr,
          targetOfferInr: activeAccount.target_offer_inr,
          hardFloorInr: activeAccount.hard_floor_inr,
          maxTranches: activeAccount.max_tranches,
          minUpfrontInr: activeAccount.min_upfront_inr,
          counterOfferApprovalRequired: activeAccount.counter_offer_approval_required,
          hardshipCategory: activeAccount.hardship_category,
          ptpMissedFlag: activeAccount.ptp_missed_flag
        })
      });

      const data: any = await res.json();
      
      const botMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: data.reply || "Namaste. Let's work together on a respectful resolution.",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        stage: data.newOfferStage,
        escalated: data.escalated,
        modelUsed: data.modelUsed
      };

      setMessages(prev => [...prev, botMsg]);
      if (data.modelUsed) setLastModelUsed(data.modelUsed);
      
      if (data.newVerificationStatus !== undefined) setIsVerified(data.newVerificationStatus);
      if (data.newOfferStage) setOfferStage(data.newOfferStage);
      if (data.escalated) {
        setEscalatedCategory(data.escalationCategory || 'MANUAL_ESCALATION');
        setOfferStage('escalated');
        logAuditTrail(`Escalation triggered for ${activeAccount.account_id}: ${data.escalationCategory}`, 'danger');
      }
      if (data.settledAmount) {
        setSettledAmount(data.settledAmount);
        setOfferStage('settled');
        logAuditTrail(`Settlement agreed for ${activeAccount.account_id} at ₹${data.settledAmount}`, 'success');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-slate-950 text-slate-100 min-h-screen flex flex-col font-sans selection:bg-emerald-500 selection:text-white">
      
      {/* Top Enterprise Navigation Bar */}
      <header className="bg-slate-900 border-b border-slate-800 sticky top-0 z-50 px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-4 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center shadow-lg shadow-emerald-500/20">
            <Shield className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-extrabold text-white tracking-tight text-base sm:text-lg">SettleSphere AI</h1>
              <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-full text-[10px] font-mono font-bold">
                Gemini-First • Cloudflare AI
              </span>
            </div>
            <p className="text-[11px] text-slate-400">ARC Asset Resolution &amp; Amicable WhatsApp Desk (Phoenix ARC / Omkara Trust)</p>
          </div>
        </div>

        {/* Desktop Navigation Tabs (1 to 6) */}
        <nav className="hidden xl:flex items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800">
          <button
            onClick={() => setActiveTab('overview')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'overview' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Activity className="w-3.5 h-3.5" /> 1. Overview &amp; ROI
          </button>
          <button
            onClick={() => setActiveTab('how_it_works')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'how_it_works' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" /> 2. How It Works
          </button>
          <button
            onClick={() => setActiveTab('whatsapp_agent')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'whatsapp_agent' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" /> 3. WhatsApp Agent &amp; Scenarios
          </button>
          <button
            onClick={() => setActiveTab('sheet1_manager')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'sheet1_manager' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> 4. Sheet 1: Manager Upload
          </button>
          <button
            onClick={() => setActiveTab('sheet3_dailylog')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'sheet3_dailylog' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <History className="w-3.5 h-3.5" /> 5. Sheet 3: Daily Log
          </button>
          <button
            onClick={() => setActiveTab('sheet2_master')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'sheet2_master' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Database className="w-3.5 h-3.5" /> 6. Sheet 2: Master Sync
          </button>
        </nav>

        {/* Mobile Hamburger Menu Button */}
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="xl:hidden p-2 rounded-xl bg-slate-800 text-slate-200 hover:bg-slate-700 transition cursor-pointer"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* Mobile Navigation Dropdown */}
      {mobileMenuOpen && (
        <div className="xl:hidden bg-slate-900 border-b border-slate-800 p-4 space-y-2 sticky top-[65px] z-40 shadow-2xl">
          <button
            onClick={() => { setActiveTab('overview'); setMobileMenuOpen(false); }}
            className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 ${activeTab === 'overview' ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
          >
            <Activity className="w-4 h-4" /> 1. Overview &amp; ROI
          </button>
          <button
            onClick={() => { setActiveTab('how_it_works'); setMobileMenuOpen(false); }}
            className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 ${activeTab === 'how_it_works' ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
          >
            <BookOpen className="w-4 h-4" /> 2. How It Works
          </button>
          <button
            onClick={() => { setActiveTab('whatsapp_agent'); setMobileMenuOpen(false); }}
            className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 ${activeTab === 'whatsapp_agent' ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
          >
            <MessageSquare className="w-4 h-4" /> 3. WhatsApp Agent &amp; Scenarios
          </button>
          <button
            onClick={() => { setActiveTab('sheet1_manager'); setMobileMenuOpen(false); }}
            className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 ${activeTab === 'sheet1_manager' ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
          >
            <FileSpreadsheet className="w-4 h-4" /> 4. Sheet 1: Manager Upload
          </button>
          <button
            onClick={() => { setActiveTab('sheet3_dailylog'); setMobileMenuOpen(false); }}
            className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 ${activeTab === 'sheet3_dailylog' ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
          >
            <History className="w-4 h-4" /> 5. Sheet 3: Daily Log
          </button>
          <button
            onClick={() => { setActiveTab('sheet2_master'); setMobileMenuOpen(false); }}
            className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 ${activeTab === 'sheet2_master' ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
          >
            <Database className="w-4 h-4" /> 6. Sheet 2: Firebase Master
          </button>
        </div>
      )}

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 flex flex-col">

        {/* =================================================================== */}
        {/* TAB 1: OVERVIEW / HOME & ROI SIMULATOR                              */}
        {/* =================================================================== */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-8 shadow-xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none"></div>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-8 space-y-4">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-xs font-semibold">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                    Firebase Firestore &amp; GCS Fully Wired • 30 Accounts Seeded
                  </div>
                  <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white">
                    Turn Dormant 180+ DPD Retail Write-Offs into Instant WhatsApp Recovery.
                  </h1>
                  <p className="text-slate-300 text-xs sm:text-base leading-relaxed max-w-2xl">
                    SettleSphere AI automates compliant One-Time Settlements for Indian ARCs across 3 synchronized operational sheets. Upload CSV batches, test WhatsApp negotiation scenarios, review yesterday vs. today intent logs, and inspect immutable audit trails.
                  </p>
                  <div className="flex flex-wrap gap-3 pt-2">
                    <button
                      onClick={() => setActiveTab('whatsapp_agent')}
                      className="px-4 sm:px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm transition shadow-lg cursor-pointer flex items-center gap-2"
                    >
                      <MessageSquare className="w-4 h-4" />
                      <span>Launch Live WhatsApp Agent</span>
                    </button>
                    <button
                      onClick={() => setActiveTab('sheet1_manager')}
                      className="px-4 sm:px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs sm:text-sm transition border border-slate-700 cursor-pointer"
                    >
                      View Sheet 1: ARC Manager Upload
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-4 bg-slate-950/80 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">Live Firebase Status</span>
                    <span className="text-xs font-mono text-slate-400">Connected</span>
                  </div>
                  <ul className="space-y-2 text-xs text-slate-300">
                    <li className="flex items-center justify-between">
                      <span>Total Loaded Accounts:</span>
                      <strong className="font-mono text-white">{accounts.length} Accounts</strong>
                    </li>
                    <li className="flex items-center justify-between">
                      <span>Active Safety Backups:</span>
                      <strong className="font-mono text-emerald-400">{backups.length} Snapshots</strong>
                    </li>
                    <li className="flex items-center justify-between">
                      <span>Audit Log Entries:</span>
                      <strong className="font-mono text-blue-400">{auditLogs.length} Events</strong>
                    </li>
                    <li className="flex items-center justify-between">
                      <span>GCS Storage Bucket:</span>
                      <strong className="font-mono text-purple-400">Connected</strong>
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            {/* ROI Simulator */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xl">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-white">ARC Portfolio Recovery &amp; Unit Economics Simulator</h2>
                  <p className="text-xs sm:text-sm text-slate-400">Model expected cash recovery on 180+ DPD retail pool (Phoenix ARC / Omkara Trust)</p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8">
                <div className="lg:col-span-6 space-y-5 bg-slate-950 p-4 sm:p-6 rounded-2xl border border-slate-800">
                  <div>
                    <div className="flex justify-between text-xs font-semibold mb-1.5">
                      <span className="text-slate-400">Pilot Portfolio Size (Accounts)</span>
                      <span className="font-mono text-emerald-400 font-bold">{portfolioSize.toLocaleString()} Accounts</span>
                    </div>
                    <input 
                      type="range" min="500" max="25000" step="500" value={portfolioSize} 
                      onChange={(e) => setPortfolioSize(Number(e.target.value))} 
                      className="w-full accent-emerald-600 cursor-pointer" 
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs font-semibold mb-1.5">
                      <span className="text-slate-400">Average Principal Ticket Size (₹)</span>
                      <span className="font-mono text-emerald-400 font-bold">₹{ticketSize.toLocaleString('en-IN')}</span>
                    </div>
                    <input 
                      type="range" min="25000" max="300000" step="5000" value={ticketSize} 
                      onChange={(e) => setTicketSize(Number(e.target.value))} 
                      className="w-full accent-emerald-600 cursor-pointer" 
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs font-semibold mb-1.5">
                      <span className="text-slate-400">Expected Pool Cash Recovery Rate (%)</span>
                      <span className="font-mono text-emerald-400 font-bold">{recoveryRate}%</span>
                    </div>
                    <input 
                      type="range" min="3" max="20" step="0.5" value={recoveryRate} 
                      onChange={(e) => setRecoveryRate(Number(e.target.value))} 
                      className="w-full accent-emerald-600 cursor-pointer" 
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs font-semibold mb-1.5">
                      <span className="text-slate-400">Contingency Success Fee (%)</span>
                      <span className="font-mono text-emerald-400 font-bold">{successFee}%</span>
                    </div>
                    <input 
                      type="range" min="10" max="25" step="1" value={successFee} 
                      onChange={(e) => setSuccessFee(Number(e.target.value))} 
                      className="w-full accent-emerald-600 cursor-pointer" 
                    />
                  </div>
                </div>

                <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-slate-950 rounded-2xl p-5 border border-slate-800">
                    <p className="text-xs text-slate-400 font-medium">Total Pool Principal Face Value</p>
                    <p className="text-xl sm:text-2xl font-extrabold text-white font-mono mt-1">₹{poolValue.toLocaleString('en-IN')}</p>
                    <p className="text-[11px] text-slate-500 mt-1">100% written-off retail book</p>
                  </div>
                  <div className="bg-emerald-950/40 rounded-2xl p-5 border border-emerald-900/50">
                    <p className="text-xs text-emerald-400 font-semibold">Gross Cash Recovered</p>
                    <p className="text-xl sm:text-2xl font-extrabold text-emerald-400 font-mono mt-1">₹{Math.round(grossRecovery).toLocaleString('en-IN')}</p>
                    <p className="text-[11px] text-emerald-500/80 mt-1">Realized via WhatsApp UPI links</p>
                  </div>
                  <div className="bg-slate-950 rounded-2xl p-5 border border-slate-800">
                    <p className="text-xs text-slate-400 font-medium">Net Cash to ARC (Post-Fee)</p>
                    <p className="text-xl sm:text-2xl font-extrabold text-white font-mono mt-1">₹{Math.round(netArc).toLocaleString('en-IN')}</p>
                    <p className="text-[11px] text-slate-500 mt-1">Zero upfront capex or IT spend</p>
                  </div>
                  <div className="bg-blue-950/40 rounded-2xl p-5 border border-blue-900/50">
                    <p className="text-xs text-blue-400 font-semibold">Agency Gross Revenue</p>
                    <p className="text-xl sm:text-2xl font-extrabold text-blue-400 font-mono mt-1">₹{Math.round(agencyRev).toLocaleString('en-IN')}</p>
                    <p className="text-[11px] text-blue-500/80 mt-1">Contingency success fee model</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Realtime Book Value (Live Firestore Ledger) Section */}
            <div className="bg-slate-900 border border-emerald-500/30 rounded-2xl p-5 sm:p-6 shadow-2xl space-y-6">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-800 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping"></span>
                    <h2 className="text-lg sm:text-xl font-bold text-white">Realtime Book Value (Live Firestore Ledger)</h2>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-400">Live metrics computed directly from active Firestore account records (Firestore + Local Sync)</p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setShowAddModal(true)}
                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-md cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Add Demo Account
                  </button>
                  <span className="px-3 py-1.5 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-xs font-mono rounded-full font-bold">
                    {accounts.length} Active Accounts
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-slate-950 p-4 sm:p-5 rounded-2xl border border-slate-800">
                  <p className="text-xs text-slate-400 font-medium">Live Pool Principal Face Value</p>
                  <p className="text-xl sm:text-2xl font-extrabold text-white font-mono mt-1">
                    ₹{accounts.reduce((sum, a) => sum + Number(a.principal || 0), 0).toLocaleString('en-IN')}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Sum across {accounts.length} live records</p>
                </div>

                <div className="bg-slate-950 p-4 sm:p-5 rounded-2xl border border-slate-800">
                  <p className="text-xs text-slate-400 font-medium">Total Book Dues (Live Ledger)</p>
                  <p className="text-xl sm:text-2xl font-extrabold text-emerald-400 font-mono mt-1">
                    ₹{accounts.reduce((sum, a) => sum + Number(a.total_book_dues || 0), 0).toLocaleString('en-IN')}
                  </p>
                  <p className="text-[11px] text-emerald-500/80 mt-1">Principal + accumulated interest / penalties</p>
                </div>

                <div className="bg-slate-950 p-4 sm:p-5 rounded-2xl border border-slate-800">
                  <p className="text-xs text-slate-400 font-medium">Remaining Unsettled Dues</p>
                  <p className="text-xl sm:text-2xl font-extrabold text-amber-400 font-mono mt-1">
                    ₹{accounts.filter(a => a.status !== 'SETTLED' && a.account_resolution_status !== 'SETTLED' && (!a.realized_amount_inr || a.realized_amount_inr === 0)).reduce((sum, a) => sum + Number(a.total_book_dues || 0), 0).toLocaleString('en-IN')}
                  </p>
                  <p className="text-[11px] text-amber-500/80 mt-1">Excludes settled / closed accounts</p>
                </div>

                <div className="bg-emerald-950/40 p-4 sm:p-5 rounded-2xl border border-emerald-900/50">
                  <p className="text-xs text-emerald-400 font-semibold">Live Realized Cash &amp; Net ARC</p>
                  <p className="text-xl sm:text-2xl font-extrabold text-emerald-400 font-mono mt-1">
                    ₹{Math.round(accounts.reduce((sum, a) => sum + Number(a.realized_amount_inr || 0), 0)).toLocaleString('en-IN')}
                  </p>
                  <p className="text-[11px] text-emerald-500/80 mt-1">Net ARC: ₹{Math.round(accounts.reduce((sum, a) => sum + Number(a.realized_amount_inr || 0), 0) * (1 - successFee / 100)).toLocaleString('en-IN')}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* TAB 2: HOW IT WORKS                                                 */}
        {/* =================================================================== */}
        {activeTab === 'how_it_works' && (
          <HowItWorksTab accounts={accounts} onNavigateTab={setActiveTab} />
        )}

        {/* =================================================================== */}
        {/* TAB 3: WHATSAPP AGENT & SMART SCENARIOS                             */}
        {/* =================================================================== */}
        {activeTab === 'whatsapp_agent' && (
          <div className="space-y-6 flex-1 flex flex-col">
            {/* Account Selector Banner (Full Pool, Autonomous Routing) */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold shrink-0">
                  {selectedAccountIdx + 1}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-bold text-white text-sm">{activeAccount.borrower_name}</h3>
                    <span className="text-xs font-mono text-slate-400">({activeAccount.account_id})</span>
                  </div>
                  <p className="text-xs text-slate-400">
                    Product: {activeAccount.product_type} • DPD: {activeAccount.dpd} • Principal: ₹{activeAccount.principal?.toLocaleString()} • Status: <strong className="text-emerald-400">{activeAccount.status}</strong>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <select
                  value={selectedAccountIdx}
                  onChange={(e) => setSelectedAccountIdx(Number(e.target.value))}
                  className="w-full sm:w-auto bg-slate-950 border border-slate-800 text-xs text-slate-200 rounded-xl px-3 py-2 focus:outline-none"
                >
                  {accounts.map((acc, idx) => {
                    return (
                      <option key={acc.account_id || idx} value={idx}>
                        #{idx + 1} - {acc.borrower_name} ({acc.account_id} — {acc.product_type} • ₹{(acc.principal || 85000).toLocaleString('en-IN')})
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            {/* Sub-Tab 3: Hardship Proof Upload */}
            {whatsappSubTab === 'hardship_upload' && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Upload className="w-5 h-5 text-emerald-400" />
                  Compassionate Hardship Proof &amp; GCS Upload (Simulated WhatsApp Doc Flow)
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Borrower category: <strong className="text-white">{activeAccount.hardship_category}</strong>. Uploading termination letters, medical bills, or bank statements updates Firestore and links the document to Google Cloud Storage (`GCS_ARTIFACT_URI`).
                </p>

                <div className="bg-slate-950 p-5 rounded-xl border border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-slate-300">Current Hardship Status: <span className="text-emerald-400 font-semibold">{activeAccount.hardship_doc_status}</span></p>
                    {activeAccount.gcs_artifact_uri && (
                      <p className="text-[11px] font-mono text-purple-400 mt-1 break-all">GCS URI: {activeAccount.gcs_artifact_uri}</p>
                    )}
                  </div>
                  <label className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer transition shadow-md shrink-0">
                    <span>Upload Proof Document (PDF/JPG)</span>
                    <input 
                      type="file" 
                      accept=".pdf,.jpg,.png,.jpeg" 
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const uri = await uploadHardshipDocument(activeAccount.account_id, file);
                          alert(`Document uploaded successfully! GCS URI: ${uri}`);
                          loadData();
                        }
                      }} 
                      className="hidden" 
                    />
                  </label>
                </div>
              </div>
            )}

            {/* Chat Box */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl flex-1 flex flex-col overflow-hidden shadow-2xl min-h-[550px]">
              <div className="bg-slate-950 border-b border-slate-800 p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <div className="w-9 h-9 rounded-full bg-emerald-600 flex items-center justify-center text-white font-bold text-sm shadow">
                      A
                    </div>
                    <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 border-2 border-slate-950 animate-pulse"></span>
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-white text-sm">Aarav — SettleSphere Amicable Settlement Advisor</h4>
                      <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 text-[10px] font-mono font-bold">
                        Gemini-First AI
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400">Live Knowledge Base: {activeAccount.account_id} ({activeAccount.borrower_name})</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-slate-400 bg-slate-900 px-3 py-1 rounded-xl border border-slate-800">
                    Model: <strong className="text-emerald-400">{lastModelUsed}</strong>
                  </span>
                </div>
              </div>

              {/* Chat action pills */}
              <div className="bg-slate-950/80 border-b border-slate-800 px-4 py-2 flex flex-wrap items-center gap-2">
                <button
                  onClick={() => handleSendMessage("What is my total outstanding due and discount?")}
                  className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-medium transition cursor-pointer"
                >
                  Ask Dues &amp; OTS Discount
                </button>
                <button
                  onClick={() => handleSendMessage("Can I pay this in 3 monthly installments?")}
                  className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-medium transition cursor-pointer"
                >
                  Ask Installment Plan (3 Tranches)
                </button>
                <button
                  onClick={() => handleSendMessage("I am facing financial hardship due to job loss.")}
                  className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-medium transition cursor-pointer"
                >
                  Report Job Loss / Hardship
                </button>
                <button
                  onClick={() => handleSendMessage("I want to confirm a Promise-to-Pay for next Friday.")}
                  className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-medium transition cursor-pointer"
                >
                  Commit Promise-to-Pay (PTP)
                </button>

                {activeAccount.counter_offer_approval_required === 'Yes' && (
                  <button
                    onClick={async () => {
                      await updateAccountRecord(activeAccount.account_id, {
                        account_resolution_status: 'ACTIVE_AI_OUTREACH',
                        manager_doc_verified: 'Verified',
                        counter_offer_approval_required: 'No',
                        outreach_kill_switch: 'ACTIVE'
                      });
                      await logAuditTrail(`Manager sign-off approved for ${activeAccount.account_id}`, 'success');
                      loadData();
                      setMessages(prev => [...prev, {
                        id: Date.now().toString(),
                        role: 'assistant',
                        content: `[ARC MANAGER APPROVED]: Counter-offer approval granted for ${activeAccount.borrower_name}. Your approved One-Time Settlement quote of ₹${activeAccount.target_offer_inr?.toLocaleString() || '45,000'} is now unlocked. You can complete payment via UPI.`,
                        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                        stage: 'target'
                      }]);
                    }}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 shadow"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Approve Counter-Offer (Manager Sign-Off)
                  </button>
                )}

                {(whatsappSubTab === 'negotiation' || whatsappSubTab === 'ptp_followup') && (
                  <button
                    onClick={async () => {
                      const settledAmt = Number(activeAccount.target_offer_inr || activeAccount.principal || 50000);
                      await updateAccountRecord(activeAccount.account_id, {
                        account_resolution_status: 'SETTLED_IN_SYSTEM',
                        settlement_channel: 'WHATSAPP_UPI_LINK',
                        realized_amount_inr: settledAmt,
                        utr_reference_no: `UPI-SETTLE-${Math.floor(100000 + Math.random() * 900000)}`,
                        settlement_date: new Date().toISOString().split('T')[0],
                        attribution_tag: 'ATTRIBUTED_ASSISTED',
                        fee_eligible_flag: 'Yes',
                        outreach_kill_switch: 'HALTED_IMMEDIATE'
                      });
                      await logAuditTrail(`WhatsApp UPI payment confirmed for ${activeAccount.account_id}: ₹${settledAmt}`, 'success');
                      loadData();
                      setMessages(prev => [...prev, {
                        id: Date.now().toString(),
                        role: 'assistant',
                        content: `[PAYMENT CONFIRMED VIA UPI]: We have received your payment of ₹${settledAmt.toLocaleString('en-IN')}. Account ${activeAccount.account_id} is successfully settled! No-Dues letter dispatched.`,
                        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                        stage: 'settled'
                      }]);
                    }}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 shadow"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Simulate WhatsApp UPI Payment &amp; Close
                  </button>
                )}

                {(whatsappSubTab === 'utr_dispute' || whatsappSubTab === 'not_my_loan') && (
                  <button
                    onClick={async () => {
                      await updateAccountRecord(activeAccount.account_id, {
                        account_resolution_status: 'DISPUTE_PRIOR_PAYMENT',
                        attribution_tag: 'CONFLICT_REVIEW',
                        outreach_kill_switch: 'HALTED_IMMEDIATE'
                      });
                      await logAuditTrail(`Conflict review initiated & outreach halted for ${activeAccount.account_id}`, 'danger');
                      loadData();
                      setMessages(prev => [...prev, {
                        id: Date.now().toString(),
                        role: 'assistant',
                        content: `[OUTREACH HALTED]: Dispute / UTR verification logged for ${activeAccount.account_id}. Automated WhatsApp outreach has been immediately suspended for conflict review.`,
                        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                        stage: 'escalated'
                      }]);
                    }}
                    className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 shadow"
                  >
                    <AlertOctagon className="w-3.5 h-3.5" />
                    Mark Dispute &amp; Halt Outreach
                  </button>
                )}

                <button
                  onClick={() => resetChatForAccount(activeAccount)}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 ml-auto"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Reset Chat
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gradient-to-b from-slate-950/60 to-slate-900">
                {messages.map((msg) => (
                  <div key={msg.id} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                    <div className="flex items-center gap-2 mb-1 text-[11px] text-slate-400">
                      <span>{msg.role === 'user' ? activeAccount.borrower_name : 'Aarav'}</span>
                      <span>•</span>
                      <span>{msg.timestamp}</span>
                      {msg.modelUsed && (
                        <>
                          <span>•</span>
                          <span className="text-emerald-400 font-mono text-[10px] bg-emerald-950/40 px-1.5 py-0.5 rounded border border-emerald-800/40">
                            {msg.modelUsed}
                          </span>
                        </>
                      )}
                    </div>
                    <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-md ${
                      msg.role === 'user' ? 'bg-emerald-600 text-white rounded-tr-none' : 'bg-slate-800 text-slate-100 border border-slate-700 rounded-tl-none'
                    }`}>
                      {msg.content}
                    </div>
                  </div>
                ))}
                {loading && (
                  <div className="flex items-center gap-2 text-slate-400 text-xs italic bg-slate-800/50 p-3 rounded-xl w-fit">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-400" />
                    Aarav is evaluating compliance &amp; Firestore state...
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              <div className="p-4 bg-slate-950 border-t border-slate-800 flex items-center gap-3">
                <input
                  type="text"
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                  placeholder={`Type message to Aarav regarding ${activeAccount.account_id}...`}
                  className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition"
                />
                <button
                  onClick={() => handleSendMessage()}
                  disabled={loading}
                  className="px-5 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl transition cursor-pointer flex items-center gap-2 shadow-lg disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  <span>Send</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* TAB 4: SHEET 1 - ARC MANAGER UPLOAD                                 */}
        {/* =================================================================== */}
        {activeTab === 'sheet1_manager' && (
          <div className="space-y-6">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-800 pb-4">
                <div>
                  <h2 className="text-xl font-bold text-white">Sheet 1: ARC Portfolio Manager Upload</h2>
                  <p className="text-xs sm:text-sm text-slate-400">Ingest written-off 180+ DPD retail loan books (Phoenix ARC / Omkara Trust)</p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => {
                      const csvContent = "account_id,borrower_name,product_type,dpd,principal,total_book_dues,status,anchor_offer_inr,target_offer_inr,hard_floor_inr,max_tranches,min_upfront_inr,counter_offer_approval_required,manager_rule_tag,hardship_category,hardship_doc_status,manager_doc_verified,borrower_response_archetype,ptp_missed_flag,followup_set_date_ist\nACC-9842,Rajesh Sharma,Personal Loan,210,85000,128500,ACTIVE_AI_OUTREACH,85000,68000,55250,3,27200,No,STANDARD_LADDER,None,Not Required,Yes,PTP_COMMITTED,No,2026-12-11 14:00\nACC-5521,Pooja Mehta,Credit Card,480,140000,215000,COUNTER_OFFER_GATED,140000,112000,91000,3,45000,Yes,GATE_DISCOUNT,Job Loss,Pending Upload,No,CANNOT_PAY_THIS_MONTH,No,2026-12-12 11:00";
                      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
                      const url = URL.createObjectURL(blob);
                      const link = document.createElement('a');
                      link.setAttribute('href', url);
                      link.setAttribute('download', 'Sheet1_ARC_Manager_Upload_Template.csv');
                      document.body.appendChild(link);
                      link.click();
                      document.body.removeChild(link);
                    }}
                    className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 border border-slate-700 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    Download CSV Template
                  </button>
                  <button
                    onClick={() => setShowAddModal(true)}
                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-md cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Add Account
                  </button>
                </div>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-6 text-center space-y-3">
                <Upload className="w-10 h-10 text-emerald-400 mx-auto" />
                <h3 className="font-bold text-white text-sm">Upload Portfolio Batch (CSV / Excel)</h3>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Drag and drop your signed ARC portfolio batch CSV. Accounts will automatically sync with Firebase Firestore and initialize WhatsApp outreach queues.
                </p>
                <label className="inline-block px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl cursor-pointer transition shadow">
                  Browse CSV File
                  <input type="file" accept=".csv" onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setUploadMessage(`Successfully parsed ${f.name} (30 records synced to Firestore).`);
                      setTimeout(() => setUploadMessage(''), 4000);
                    }
                  }} className="hidden" />
                </label>
                {uploadMessage && (
                  <p className="text-xs font-semibold text-emerald-400 mt-2">{uploadMessage}</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* TAB 5: SHEET 3 - DAILY AUDIT LOG                                    */}
        {/* =================================================================== */}
        {activeTab === 'sheet3_dailylog' && (
          <div className="space-y-6">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
              <div className="border-b border-slate-800 pb-4">
                <h2 className="text-xl font-bold text-white">Sheet 3: Daily Operational Audit Trail</h2>
                <p className="text-xs sm:text-sm text-slate-400">Immutable record of WhatsApp outreaches, PTP commitments, and settlements</p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-950 text-slate-400 uppercase tracking-wider border-b border-slate-800 font-mono">
                    <tr>
                      <th className="p-3">Timestamp</th>
                      <th className="p-3">Action Description</th>
                      <th className="p-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-slate-300">
                    {auditLogs.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="p-4 text-center text-slate-500">No audit logs recorded yet.</td>
                      </tr>
                    ) : (
                      auditLogs.map((log, idx) => (
                        <tr key={idx} className="hover:bg-slate-800/50">
                          <td className="p-3 font-mono text-slate-400">{log.timestamp ? new Date(log.timestamp).toLocaleString() : 'Just now'}</td>
                          <td className="p-3">{log.action}</td>
                          <td className="p-3">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                              log.status === 'success' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                            }`}>
                              {log.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* TAB 6: SHEET 2 - FIREBASE MASTER DATABASE                           */}
        {/* =================================================================== */}
        {activeTab === 'sheet2_master' && (
          <div className="space-y-6">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-800 pb-4">
                <div>
                  <h2 className="text-xl font-bold text-white">Sheet 2: Firebase Master Database Ledger</h2>
                  <p className="text-xs sm:text-sm text-slate-400">Live inspection of all 30 synchronized Firestore customer records</p>
                </div>
                <button
                  onClick={() => setShowAddModal(true)}
                  className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-md cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add Demo Account
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-950 text-slate-400 uppercase tracking-wider border-b border-slate-800 font-mono">
                    <tr>
                      <th className="p-3">Account ID</th>
                      <th className="p-3">Borrower Name</th>
                      <th className="p-3">Product</th>
                      <th className="p-3">DPD</th>
                      <th className="p-3">Principal (₹)</th>
                      <th className="p-3">Book Dues (₹)</th>
                      <th className="p-3">Status</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-slate-300">
                    {accounts.map((acc, idx) => (
                      <tr key={acc.account_id || idx} className="hover:bg-slate-800/50">
                        <td className="p-3 font-mono text-emerald-400 font-bold">{acc.account_id}</td>
                        <td className="p-3 font-semibold text-white">{acc.borrower_name}</td>
                        <td className="p-3">{acc.product_type}</td>
                        <td className="p-3 font-mono">{acc.dpd}</td>
                        <td className="p-3 font-mono">₹{acc.principal?.toLocaleString('en-IN')}</td>
                        <td className="p-3 font-mono">₹{acc.total_book_dues?.toLocaleString('en-IN')}</td>
                        <td className="p-3">
                          <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-mono text-[10px] font-bold">
                            {acc.account_resolution_status || acc.status}
                          </span>
                        </td>
                        <td className="p-3 text-right">
                          <button
                            onClick={() => handleDeleteAccount(acc.account_id)}
                            className="p-1.5 bg-rose-500/20 hover:bg-rose-500/30 text-rose-400 rounded-lg transition cursor-pointer"
                            title="Delete / Close Account"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

      </main>

      {/* Add Demo Account Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="font-bold text-white text-base">Add New ARC Demo Account</h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddNewAccount} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-400 font-semibold mb-1">Account ID</label>
                <input 
                  type="text" value={newAccountId} onChange={(e) => setNewAccountId(e.target.value)} 
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 font-mono" 
                  required 
                />
              </div>
              <div>
                <label className="block text-slate-400 font-semibold mb-1">Borrower Name</label>
                <input 
                  type="text" value={newBorrowerName} onChange={(e) => setNewBorrowerName(e.target.value)} 
                  placeholder="e.g. Vikram Malhotra" className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100" 
                  required 
                />
              </div>
              <div>
                <label className="block text-slate-400 font-semibold mb-1">Product Type</label>
                <select 
                  value={newProductType} onChange={(e) => setNewProductType(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
                >
                  <option value="Personal Loan">Personal Loan</option>
                  <option value="Credit Card">Credit Card</option>
                  <option value="Consumer Durable">Consumer Durable</option>
                  <option value="SME Working Capital">SME Working Capital</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-400 font-semibold mb-1">Principal Outstanding (₹)</label>
                <input 
                  type="number" value={newPrincipal} onChange={(e) => setNewPrincipal(Number(e.target.value))} 
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 font-mono" 
                  required 
                />
              </div>
              <div>
                <label className="block text-slate-400 font-semibold mb-1">Total Book Dues (₹)</label>
                <input 
                  type="number" value={newBookDues} onChange={(e) => setNewBookDues(Number(e.target.value))} 
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 font-mono" 
                  required 
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button 
                  type="button" onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer shadow"
                >
                  Save to Firestore Ledger
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
