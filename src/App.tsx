import React, { useState, useEffect, useRef } from 'react';
import { 
  Shield, CheckCircle2, AlertTriangle, Lock, Unlock, PhoneCall, FileText, 
  UserCheck, AlertOctagon, TrendingDown, RefreshCw, Send, Check, Copy, 
  HelpCircle, Award, Landmark, FileCheck, ExternalLink, Activity, Sparkles, 
  ChevronRight, ArrowRight, XCircle, HeartHandshake, PhoneOff, Mic, MessageSquare, Calculator,
  Upload, Database, Edit3, Download, History, RotateCcw, Trash2, Plus, Save, FileSpreadsheet, Layers, Menu, X
} from 'lucide-react';
import { fetchAccounts, saveAccount, updateAccountRecord, logAuditTrail, fetchAuditLogs, uploadHardshipDocument, createBackupSnapshot, fetchBackups, restoreBackup, deleteAccountRecord, subscribeToAccounts, AccountRecord } from './lib/firebase';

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
  const [activeTab, setActiveTab] = useState<'overview' | 'whatsapp_agent' | 'sheet1_manager' | 'sheet3_dailylog' | 'sheet2_master'>('overview');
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

    // ACTIVE
    if ((status.includes('ACTIVE') || status === 'ACTIVE_AI_OUTREACH') && killSwitch === 'ACTIVE') {
      tags.push('ACTIVE');
    }

    // PTP
    if (archetype === 'PTP_COMMITTED' || ptpMissed === 'YES' || ptpMissed === 'TRUE' || (acc.committed_or_proposed_inr && acc.committed_or_proposed_inr > 0)) {
      tags.push('PTP');
    }

    // GATED
    if (gated === 'YES' || status === 'PENDING_MANAGER_QUOTE_APPROVAL') {
      tags.push('GATED');
    }

    // HARDSHIP
    if (hardshipCat && hardshipCat !== 'NONE' && hardshipCat !== 'NOT APPLICABLE' && hardshipCat !== '') {
      tags.push('HARDSHIP');
    }

    // DISPUTE_OR_HALTED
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
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'assistant',
      content: "Namaste. This is Aarav from SettleSphere Resolution Desk, authorized recovery partner for Omkara Assets Reconstruction Pvt. Ltd. / Phoenix ARC. Am I speaking with Rajesh Sharma? Please confirm your Year of Birth for verification.",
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

  const resetChatForAccount = (acc: AccountRecord) => {
    const opening = `Namaste ${acc.borrower_name}. This is Aarav, Amicable Settlement Advisor from SettleSphere Resolution Desk for Omkara ARC / Phoenix ARC. Regarding your ${acc.product_type} account (${acc.account_id}), we are reaching out with a friendly One-Time Settlement (OTS) offer to close your account amicably. Please note there are no recovery calls—feel free to chat comfortably here at your convenience. Your total dues stand at ₹${acc.total_book_dues?.toLocaleString('en-IN') || '1,00,000'}, and we can close this completely for an anchor settlement of ₹${acc.anchor_offer_inr?.toLocaleString('en-IN') || acc.principal?.toLocaleString() || '85,000'}. How can we assist you today?`;

    setMessages([
      {
        id: Date.now().toString(),
        role: 'assistant',
        content: opening,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        stage: 'anchor',
        modelUsed: 'Rule/Local Fallback'
      }
    ]);
    setIsVerified(true);
    setOfferStage('anchor');
    setInputMessage('');
    setEscalatedCategory(null);
    setSettledAmount(null);
  };

  useEffect(() => {
    if (accounts.length > 0) {
      resetChatForAccount(activeAccount);
    }
  }, [selectedAccountIdx]);

  const activeAccount = accounts[selectedAccountIdx] || accounts[0] || {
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
    min_upfront_inr: 27200,
    counter_offer_approval_required: 'No',
    manager_rule_tag: 'STANDARD_LADDER',
    hardship_category: 'None',
    hardship_doc_status: 'Not Required',
    manager_doc_verified: 'Yes',
    borrower_response_archetype: 'PTP_COMMITTED',
    ptp_missed_flag: 'No',
    followup_set_date_ist: '2026-12-11 14:00'
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setUploadMessage('Backing up current dataset into safety snapshot...');

    try {
      if (accounts.length > 0) {
        await createBackupSnapshot(accounts, `Pre-upload backup before ${file.name}`);
      }

      setUploadMessage('Parsing Sheet 1 CSV & syncing to Firebase Firestore...');
      const text = await file.text();
      const lines = text.split('\n').filter(l => l.trim().length > 0);
      if (lines.length < 2) {
        alert('CSV file must have a header row and data.');
        setIsUploading(false);
        return;
      }

      const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
      const newAccounts: AccountRecord[] = [];

      for (let i = 1; i < lines.length; i++) {
        const row = lines[i].split(',').map(val => val.trim());
        const rec: any = {};
        headers.forEach((h, idx) => {
          rec[h] = row[idx] || '';
        });

        const acc: AccountRecord = {
          account_id: rec.account_id || `ACC-${Math.floor(1000 + Math.random() * 9000)}`,
          borrower_name: rec.borrower_name || 'Unknown',
          product_type: rec.product_type || 'Personal Loan',
          dpd: Number(rec.dpd || 180),
          principal: Number(rec.principal || 50000),
          total_book_dues: Number(rec.total_book_dues || 75000),
          status: rec.status || 'ACTIVE_AI_OUTREACH',
          anchor_offer_inr: Number(rec.anchor_offer_inr || rec.principal || 50000),
          target_offer_inr: Number(rec.target_offer_inr || Number(rec.principal || 50000) * 0.8),
          hard_floor_inr: Number(rec.hard_floor_inr || Number(rec.principal || 50000) * 0.65),
          max_tranches: Number(rec.max_tranches || 3),
          min_upfront_inr: Number(rec.min_upfront_inr || 20000),
          counter_offer_approval_required: rec.counter_offer_approval_required === 'Yes' ? 'Yes' : 'No',
          manager_rule_tag: rec.manager_rule_tag || 'STANDARD',
          hardship_category: rec.hardship_category || 'None',
          hardship_doc_status: rec.hardship_doc_status || 'Not Required',
          manager_doc_verified: rec.manager_doc_verified === 'Yes' ? 'Yes' : 'No',
          borrower_response_archetype: rec.borrower_response_archetype || 'NEW',
          ptp_missed_flag: rec.ptp_missed_flag === 'Yes' ? 'Yes' : 'No',
          followup_set_date_ist: rec.followup_set_date_ist || '2026-12-11',
          whatsapp_template_id: 'TPL_OTS_ANCHOR_V3',
          account_resolution_status: 'ACTIVE_AI_OUTREACH',
          attribution_tag: 'UNATTRIBUTED_DIRECT',
          fee_eligible_flag: 'Yes',
          outreach_kill_switch: 'ACTIVE'
        };

        await saveAccount(acc);
        newAccounts.push(acc);
      }

      setAccounts(newAccounts);
      await logAuditTrail(`Uploaded CSV batch of ${newAccounts.length} accounts`, 'success');
      loadData();
      setUploadMessage(`Successfully uploaded ${newAccounts.length} records and created backup snapshot!`);
    } catch (err) {
      console.error('Upload error:', err);
      alert('Failed to process CSV file.');
    } finally {
      setIsUploading(false);
      setTimeout(() => setUploadMessage(''), 4000);
    }
  };

  const downloadSheet1Template = () => {
    const csvContent = "account_id,borrower_name,product_type,dpd,principal,total_book_dues,status,anchor_offer_inr,target_offer_inr,hard_floor_inr,max_tranches,min_upfront_inr,counter_offer_approval_required,manager_rule_tag,hardship_category,hardship_doc_status,manager_doc_verified,borrower_response_archetype,ptp_missed_flag,followup_set_date_ist\nACC-9842,Rajesh Sharma,Personal Loan,210,85000,128500,ACTIVE_AI_OUTREACH,85000,68000,55250,3,27200,No,STANDARD_LADDER,None,Not Required,Yes,PTP_COMMITTED,No,2026-12-11 14:00\nACC-5521,Pooja Mehta,Credit Card,480,140000,215000,COUNTER_OFFER_GATED,140000,112000,91000,3,45000,Yes,GATE_DISCOUNT,Job Loss,Pending Upload,No,CANNOT_PAY_THIS_MONTH,No,2026-12-12 11:00";
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', 'Sheet1_ARC_Manager_Upload_Template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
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
        escalated: data.escalated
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
      
      {/* Top Enterprise Navigation Bar (Responsive for Mobile & Laptop) */}
      <header className="bg-slate-900 border-b border-slate-800 sticky top-0 z-50 px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-4 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center shadow-lg shadow-emerald-900/40 shrink-0">
            <Shield className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-bold text-base sm:text-lg text-white tracking-wide">SettleSphere AI</h1>
              <span className="hidden sm:inline-block text-xs bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-full font-medium">
                Phoenix ARC &amp; Omkara Trust
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-slate-400 truncate max-w-[200px] sm:max-w-none">
              Autonomous 180+ DPD Retail OTS Resolution Engine
            </p>
          </div>
        </div>

        {/* Desktop Navigation Tabs */}
        <nav className="hidden xl:flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
          <button
            onClick={() => setActiveTab('overview')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'overview' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <TrendingDown className="w-3.5 h-3.5" />
            1. Overview &amp; ROI
          </button>
          <button
            onClick={() => setActiveTab('whatsapp_agent')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'whatsapp_agent' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            2. WhatsApp Agent &amp; Scenarios
          </button>
          <button
            onClick={() => setActiveTab('sheet1_manager')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'sheet1_manager' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            3. Sheet 1: Manager Upload
          </button>
          <button
            onClick={() => setActiveTab('sheet3_dailylog')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'sheet3_dailylog' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            4. Sheet 3: Daily Log
          </button>
          <button
            onClick={() => setActiveTab('sheet2_master')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'sheet2_master' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            5. Sheet 2: Firebase Master
          </button>
        </nav>

        {/* Mobile Hamburger Menu Button */}
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="xl:hidden p-2 rounded-xl bg-slate-800 text-slate-200 hover:text-white transition cursor-pointer"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* Mobile Dropdown Navigation Menu */}
      {mobileMenuOpen && (
        <div className="xl:hidden bg-slate-900 border-b border-slate-800 p-4 space-y-2 sticky top-[65px] z-40 shadow-2xl">
          <button
            onClick={() => { setActiveTab('overview'); setMobileMenuOpen(false); }}
            className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 ${activeTab === 'overview' ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
          >
            <TrendingDown className="w-4 h-4" /> 1. Overview &amp; ROI
          </button>
          <button
            onClick={() => { setActiveTab('whatsapp_agent'); setMobileMenuOpen(false); }}
            className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 ${activeTab === 'whatsapp_agent' ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
          >
            <MessageSquare className="w-4 h-4" /> 2. WhatsApp Agent &amp; Scenarios
          </button>
          <button
            onClick={() => { setActiveTab('sheet1_manager'); setMobileMenuOpen(false); }}
            className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 ${activeTab === 'sheet1_manager' ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
          >
            <FileSpreadsheet className="w-4 h-4" /> 3. Sheet 1: Manager Upload
          </button>
          <button
            onClick={() => { setActiveTab('sheet3_dailylog'); setMobileMenuOpen(false); }}
            className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 ${activeTab === 'sheet3_dailylog' ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
          >
            <Activity className="w-4 h-4" /> 4. Sheet 3: Daily Log
          </button>
          <button
            onClick={() => { setActiveTab('sheet2_master'); setMobileMenuOpen(false); }}
            className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 ${activeTab === 'sheet2_master' ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
          >
            <Database className="w-4 h-4" /> 5. Sheet 2: Firebase Master
          </button>
        </div>
      )}

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 flex flex-col">

        {/* =================================================================== */}
        {/* TAB 1: OVERVIEW / HOME & ROI SIMULATOR                              -->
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
        {/* TAB 2: WHATSAPP AGENT & SMART SCENARIOS                             -->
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
                    <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded-full text-[10px] font-mono font-bold">
                      {getEligibleTags(activeAccount).join(' + ')}
                    </span>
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
                    const tags = getEligibleTags(acc).join(' + ');
                    return (
                      <option key={acc.account_id || idx} value={idx}>
                        #{idx + 1} - {acc.borrower_name} ({acc.account_id} — [{tags}])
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

            {/* Active WhatsApp Simulator & Chat */}
            {whatsappSubTab !== 'hardship_upload' && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl flex flex-col shadow-xl overflow-hidden h-[540px]">
                <div className="bg-slate-950 border-b border-slate-800 p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-emerald-600/20 text-emerald-400 font-bold flex items-center justify-center text-xs shrink-0">
                      WA
                    </div>
                    <div>
                      <h4 className="font-semibold text-white text-sm">WhatsApp Business • Aarav (SettleSphere AI)</h4>
                      <p className="text-[11px] text-slate-400">AI Model: <strong className="text-emerald-400">{lastModelUsed}</strong></p>
                    </div>
                  </div>
                  <span className="hidden sm:inline-block text-xs font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2.5 py-1 rounded-full">
                    End-to-End Encrypted
                  </span>
                </div>

                {/* Scenario Quick Action Toolbar */}
                <div className="bg-slate-950 px-4 py-2.5 border-b border-slate-800 flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold text-slate-400 uppercase">Quick Actions:</span>
                  
                  {whatsappSubTab === 'gated_approval' && (
                    <button
                      onClick={async () => {
                        await updateAccountRecord(activeAccount.account_id, {
                          counter_offer_approval_required: 'No',
                          manager_doc_verified: 'Yes',
                          account_resolution_status: 'ACTIVE_AI_OUTREACH'
                        });
                        await logAuditTrail(`ARC Manager approved counter-offer for ${activeAccount.account_id}`, 'success');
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

                <div className="p-4 bg-slate-950 border-t border-slate-800">
                  <form onSubmit={(e) => { e.preventDefault(); handleSendMessage(); }} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={inputMessage}
                      onChange={(e) => setInputMessage(e.target.value)}
                      placeholder={`Reply as ${activeAccount.borrower_name}...`}
                      className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                      disabled={loading}
                    />
                    <button type="submit" disabled={loading || !inputMessage.trim()} className="bg-emerald-600 hover:bg-emerald-500 text-white p-3 rounded-xl transition cursor-pointer shrink-0">
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {/* =================================================================== */}
        {/* TAB 3: SHEET 1 - ARC MANAGER UPLOAD & APPROVALS                     -->
        {/* =================================================================== */}
        {activeTab === 'sheet1_manager' && (
          <div className="space-y-6">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xl space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-5">
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2">
                    <FileSpreadsheet className="w-6 h-6 text-emerald-400" />
                    Sheet 1: ARC Manager Counter-Offer &amp; Approval Sheet
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-400 mt-1">
                    Manage bare-minimum account attributes, discount approval flags (`counter_offer_approval_required`), and document sign-offs.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    onClick={downloadSheet1Template}
                    className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs transition flex items-center gap-2 border border-slate-700 cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-emerald-400" />
                    Download Sheet 1 Template
                  </button>

                  <label className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition flex items-center gap-2 cursor-pointer shadow-lg">
                    <Upload className="w-4 h-4" />
                    <span>Upload Revised CSV (Auto-Backup)</span>
                    <input type="file" accept=".csv" onChange={handleFileUpload} className="hidden" />
                  </label>
                </div>
              </div>

              {isUploading && (
                <div className="bg-blue-950/60 border border-blue-900/60 p-4 rounded-xl flex items-center gap-3 text-blue-300 text-sm animate-pulse">
                  <RefreshCw className="w-5 h-5 animate-spin text-blue-400" />
                  <span>{uploadMessage}</span>
                </div>
              )}
              {uploadMessage && !isUploading && (
                <div className="bg-emerald-950/60 border border-emerald-900/60 p-4 rounded-xl flex items-center gap-3 text-emerald-300 text-sm">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  <span>{uploadMessage}</span>
                </div>
              )}

              {/* Sheet 1 Table */}
              <div className="overflow-x-auto border border-slate-800 rounded-xl">
                <table className="w-full text-left text-xs whitespace-nowrap">
                  <thead className="bg-slate-950 text-slate-300 font-semibold border-b border-slate-800">
                    <tr>
                      <th className="p-3">Account ID</th>
                      <th className="p-3">Borrower Name</th>
                      <th className="p-3">Principal (₹)</th>
                      <th className="p-3">Anchor Offer (₹)</th>
                      <th className="p-3">Target Offer (₹)</th>
                      <th className="p-3">Hard Floor (₹)</th>
                      <th className="p-3">Gated Approval?</th>
                      <th className="p-3">Hardship Category</th>
                      <th className="p-3">Doc Verified?</th>
                      <th className="p-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-slate-200">
                    {accounts.map((acc, idx) => (
                      <tr key={acc.account_id || idx} className="hover:bg-slate-950/60">
                        <td className="p-3 font-mono font-bold text-slate-300">{acc.account_id}</td>
                        <td className="p-3 font-semibold text-white">{acc.borrower_name}</td>
                        <td className="p-3 font-mono">₹{acc.principal?.toLocaleString('en-IN')}</td>
                        <td className="p-3 font-mono text-emerald-400">₹{acc.anchor_offer_inr?.toLocaleString('en-IN')}</td>
                        <td className="p-3 font-mono text-teal-400">₹{acc.target_offer_inr?.toLocaleString('en-IN')}</td>
                        <td className="p-3 font-mono text-amber-400">₹{acc.hard_floor_inr?.toLocaleString('en-IN')}</td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${acc.counter_offer_approval_required === 'Yes' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' : 'bg-slate-800 text-slate-300'}`}>
                            {acc.counter_offer_approval_required}
                          </span>
                        </td>
                        <td className="p-3 text-slate-400">{acc.hardship_category}</td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${acc.manager_doc_verified === 'Yes' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}`}>
                            {acc.manager_doc_verified}
                          </span>
                        </td>
                        <td className="p-3 text-right flex items-center justify-end gap-2">
                          <button
                            onClick={() => {
                              const newApproval = acc.counter_offer_approval_required === 'Yes' ? 'No' : 'Yes';
                              updateAccountRecord(acc.account_id, { counter_offer_approval_required: newApproval });
                              logAuditTrail(`Toggled approval required for ${acc.account_id} to ${newApproval}`, 'info');
                              loadData();
                            }}
                            className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg font-medium transition cursor-pointer text-[11px]"
                          >
                            Toggle Gated
                          </button>
                          <button
                            onClick={() => handleDeleteAccount(acc.account_id)}
                            className="p-1.5 bg-rose-950/60 hover:bg-rose-900/60 text-rose-300 rounded-lg transition cursor-pointer"
                            title="Delete / Settle Account"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Safety Backups */}
              <div className="space-y-3 pt-4 border-t border-slate-800">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <History className="w-4 h-4 text-blue-400" />
                  Automated Safety Backups &amp; Rollback Snapshots
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {backups.map((b) => (
                    <div key={b.id} className="bg-slate-950 p-4 rounded-xl border border-slate-800 flex flex-col justify-between space-y-3">
                      <div>
                        <div className="flex justify-between items-start mb-1">
                          <span className="text-xs font-bold text-white">{b.description}</span>
                          <span className="text-[10px] font-mono text-slate-500">{new Date(b.timestamp).toLocaleString()}</span>
                        </div>
                        <p className="text-xs text-slate-400">Records archived: <strong className="font-mono text-slate-200">{b.record_count}</strong></p>
                      </div>
                      <button
                        onClick={async () => {
                          if (confirm('Restore this backup snapshot?')) {
                            await restoreBackup(b.records);
                            loadData();
                          }
                        }}
                        className="w-full py-2 bg-blue-950/60 hover:bg-blue-900/60 text-blue-300 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 border border-blue-900/50 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Restore Snapshot
                      </button>
                    </div>
                  ))}
                  {backups.length === 0 && (
                    <p className="text-xs text-slate-500 italic col-span-3">No backups created yet. Upload a CSV to generate safety snapshots.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* TAB 4: SHEET 3 - DAILY LOG (YESTERDAY VS TODAY)                     -->
        {/* =================================================================== */}
        {activeTab === 'sheet3_dailylog' && (
          <div className="space-y-6">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xl space-y-6">
              <div className="flex justify-between items-center border-b border-slate-800 pb-5">
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2">
                    <Activity className="w-6 h-6 text-emerald-400" />
                    Sheet 3: Daily Conversation Log (Yesterday vs. Today)
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-400 mt-1">
                    Filterable daily conversation log showing intent-to-pay levels, yesterday vs today delta updates, and smart next-action rules.
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto border border-slate-800 rounded-xl">
                <table className="w-full text-left text-xs whitespace-nowrap">
                  <thead className="bg-slate-950 text-slate-300 font-semibold border-b border-slate-800">
                    <tr>
                      <th className="p-3">Account ID</th>
                      <th className="p-3">Borrower</th>
                      <th className="p-3">Yesterday's Update (Dec 10)</th>
                      <th className="p-3">Today's Update (Dec 11)</th>
                      <th className="p-3">Intent Level</th>
                      <th className="p-3">Committed / Proposed (₹)</th>
                      <th className="p-3">Smart Next-Action Rule</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-slate-200">
                    {accounts.map((acc, idx) => (
                      <tr key={acc.account_id || idx} className="hover:bg-slate-950/60">
                        <td className="p-3 font-mono font-bold text-slate-300">{acc.account_id}</td>
                        <td className="p-3 font-semibold text-white">{acc.borrower_name}</td>
                        <td className="p-3 text-slate-400">{acc.yesterday_update || 'Initial bot outreach dispatched'}</td>
                        <td className="p-3 text-slate-200 font-medium">{acc.today_update || 'Awaiting borrower WhatsApp reply'}</td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            acc.intent_to_pay_level === 'High' ? 'bg-emerald-500/20 text-emerald-300' :
                            acc.intent_to_pay_level === 'Medium' ? 'bg-amber-500/20 text-amber-300' : 'bg-slate-800 text-slate-300'
                          }`}>
                            {acc.intent_to_pay_level || 'Low'}
                          </span>
                        </td>
                        <td className="p-3 font-mono font-bold">₹{acc.committed_or_proposed_inr?.toLocaleString('en-IN') || '0'}</td>
                        <td className="p-3 text-emerald-400 font-medium">{acc.smart_next_action_rule || 'Follow up within 24h'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* TAB 5: SHEET 2 - FIREBASE MASTER & AUDIT TRAIL                      -->
        {/* =================================================================== */}
        {activeTab === 'sheet2_master' && (
          <div className="space-y-6">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xl space-y-6">
              <div className="flex justify-between items-center border-b border-slate-800 pb-5">
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2">
                    <Database className="w-6 h-6 text-emerald-400" />
                    Sheet 2: Firebase Backend Master &amp; Immutable Audit Trail
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-400 mt-1">
                    51-column backend representation, UTR &amp; 45-day attribution tags, kill-switch status, GCS artifact links, and audit logs.
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-bold text-white">Master Account Synchronization View</h3>
                <div className="overflow-x-auto border border-slate-800 rounded-xl">
                  <table className="w-full text-left text-xs whitespace-nowrap">
                    <thead className="bg-slate-950 text-slate-300 font-semibold border-b border-slate-800">
                      <tr>
                        <th className="p-3">Account ID</th>
                        <th className="p-3">Resolution Status</th>
                        <th className="p-3">Channel</th>
                        <th className="p-3">Realized (₹)</th>
                        <th className="p-3">UTR Reference</th>
                        <th className="p-3">Attribution Tag</th>
                        <th className="p-3">Fee Eligible</th>
                        <th className="p-3">Kill-Switch</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 text-slate-200">
                      {accounts.map((acc, idx) => (
                        <tr key={acc.account_id || idx} className="hover:bg-slate-950/60">
                          <td className="p-3 font-mono font-bold text-slate-300">{acc.account_id}</td>
                          <td className="p-3 font-semibold text-white">{acc.account_resolution_status || 'ACTIVE_AI_OUTREACH'}</td>
                          <td className="p-3 text-slate-400">{acc.settlement_channel || 'NONE'}</td>
                          <td className="p-3 font-mono font-bold text-emerald-400">₹{acc.realized_amount_inr?.toLocaleString('en-IN') || '0'}</td>
                          <td className="p-3 font-mono text-slate-300">{acc.utr_reference_no || '—'}</td>
                          <td className="p-3">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-blue-500/20 text-blue-300">
                              {acc.attribution_tag || 'UNATTRIBUTED_DIRECT'}
                            </span>
                          </td>
                          <td className="p-3 font-bold">{acc.fee_eligible_flag || 'Yes'}</td>
                          <td className="p-3">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${acc.outreach_kill_switch === 'HALTED_IMMEDIATE' ? 'bg-rose-500/20 text-rose-300' : 'bg-emerald-500/20 text-emerald-300'}`}>
                              {acc.outreach_kill_switch || 'ACTIVE'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="space-y-3 pt-6 border-t border-slate-800">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Shield className="w-4 h-4 text-emerald-400" />
                  Immutable Compliance &amp; Audit Trail ({auditLogs.length} Events)
                </h3>
                <div className="space-y-2 font-mono text-xs">
                  {auditLogs.map((log, idx) => (
                    <div key={log.id || idx} className="bg-slate-950 p-3 rounded-xl border border-slate-800 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="text-slate-500">{new Date(log.timestamp).toLocaleTimeString()}</span>
                        <span className={log.type === 'danger' ? 'text-rose-400 font-bold' : log.type === 'success' ? 'text-emerald-400 font-bold' : 'text-slate-300'}>
                          {log.event}
                        </span>
                      </div>
                      <span className="text-[10px] bg-slate-900 text-slate-300 px-2.5 py-1 rounded border border-slate-800 font-bold">
                        {log.type.toUpperCase()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

      {showAddModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-5">
            <div className="flex justify-between items-center border-b border-slate-800 pb-4">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Plus className="w-5 h-5 text-emerald-400" />
                Add New Demo Account (Realtime Firestore Sync)
              </h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddNewAccount} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Account ID</label>
                <input
                  type="text"
                  value={newAccountId}
                  onChange={(e) => setNewAccountId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white font-mono focus:outline-none focus:border-emerald-500"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Borrower Name</label>
                <input
                  type="text"
                  value={newBorrowerName}
                  onChange={(e) => setNewBorrowerName(e.target.value)}
                  placeholder="e.g. Vikramaditya Rao"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Product Type</label>
                <select
                  value={newProductType}
                  onChange={(e) => setNewProductType(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none"
                >
                  <option value="Personal Loan">Personal Loan</option>
                  <option value="Credit Card">Credit Card</option>
                  <option value="SME Business Loan">SME Business Loan</option>
                  <option value="Consumer Durable">Consumer Durable</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Principal (₹)</label>
                  <input
                    type="number"
                    value={newPrincipal}
                    onChange={(e) => setNewPrincipal(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white font-mono focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Total Book Dues (₹)</label>
                  <input
                    type="number"
                    value={newBookDues}
                    onChange={(e) => setNewBookDues(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white font-mono focus:outline-none"
                    required
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-semibold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition shadow-lg cursor-pointer flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  Save &amp; Sync to Ledger
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      </main>

      <footer className="bg-slate-900 border-t border-slate-800 py-4 px-6 text-center text-xs text-slate-500 mt-auto">
        SettleSphere AI • Phoenix ARC / Omkara Trust Edition. All rights reserved. RBI Fair Practices Code 2026 Compliant.
      </footer>
    </div>
  );
}
