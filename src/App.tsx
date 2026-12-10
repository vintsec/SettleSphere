import React, { useState, useEffect, useRef } from 'react';
import { 
  Shield, CheckCircle2, AlertTriangle, Lock, Unlock, PhoneCall, FileText, 
  UserCheck, AlertOctagon, TrendingDown, RefreshCw, Send, Check, Copy, 
  HelpCircle, Award, Landmark, FileCheck, ExternalLink, Activity, Sparkles, 
  ChevronRight, ArrowRight, XCircle, HeartHandshake, PhoneOff, Mic, MessageSquare, Calculator,
  Upload, Database, Edit3, Download, History, RotateCcw, Trash2, Plus, Save
} from 'lucide-react';
import { fetchCustomers, saveCustomer, updateCustomerRecord, createBackupSnapshot, fetchBackups, restoreBackup, CustomerRecord } from './lib/firebase';

interface Message {
  id: string;
  role: 'assistant' | 'user' | 'system';
  content: string;
  timestamp: string;
  stage?: string;
  escalated?: boolean;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<'overview' | 'sandbox' | 'arc_manager' | 'audit' | 'matrix' | 'sanction'>('overview');
  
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

  // Reconciliation & UTR Feed state
  const [accountResolutionStatus, setAccountResolutionStatus] = useState('ACTIVE_AI_OUTREACH');
  const [settlementChannel, setSettlementChannel] = useState('NONE');
  const [realizedAmountInr, setRealizedAmountInr] = useState(0);
  const [utrReferenceNo, setUtrReferenceNo] = useState('');
  const [attributionTag, setAttributionTag] = useState('UNATTRIBUTED_DIRECT');
  const [outreachKillSwitch, setOutreachKillSwitch] = useState('ACTIVE');
  const [customRuleOverride, setCustomRuleOverride] = useState('NONE');

  // Firebase Firestore Customer Records state for ARC Head
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [backups, setBackups] = useState<any[]>([]);
  const [editingCustomer, setEditingCustomer] = useState<CustomerRecord | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState('');

  // Negotiation state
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
  const [auditLogs, setAuditLogs] = useState<any[]>([
    { id: 1, timestamp: new Date().toLocaleTimeString(), event: 'Session initialized. Privacy Lock ACTIVE. Phoenix ARC / Omkara trust context loaded.', type: 'info' }
  ]);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Load Firestore customer records on mount
  useEffect(() => {
    loadCustomerData();
  }, []);

  const loadCustomerData = async () => {
    try {
      const data = await fetchCustomers();
      if (data.length === 0) {
        // Seed default records if empty
        const defaultRecs: CustomerRecord[] = [
          { account_id: 'ACC-9842', borrower_name: 'Rajesh Sharma', principal: 85000, total_book_dues: 128500, dpd: 210, product_type: 'Personal Loan', phone: '+919876543210', status: 'ACTIVE' },
          { account_id: 'ACC-5521', borrower_name: 'Pooja Mehta', principal: 140000, total_book_dues: 215000, dpd: 480, product_type: 'Credit Card', phone: '+919811223344', status: 'ACTIVE' },
          { account_id: 'ACC-7783', borrower_name: 'Vikram Singh', principal: 42000, total_book_dues: 78000, dpd: 810, product_type: 'Consumer Durable', phone: '+919988776655', status: 'HARDSHIP' }
        ];
        for (const r of defaultRecs) {
          await saveCustomer(r);
        }
        setCustomers(defaultRecs);
      } else {
        setCustomers(data);
      }
      const bList = await fetchBackups();
      setBackups(bList);
    } catch (err) {
      console.error('Error loading customer data:', err);
    }
  };

  // Handle CSV file upload & backup creation
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setUploadMessage('Backing up current customer dataset...');

    try {
      // 1. Create backup snapshot of current records before overwriting
      if (customers.length > 0) {
        await createBackupSnapshot(customers, `Pre-upload backup before ${file.name}`);
      }

      setUploadMessage('Parsing CSV and syncing to Firestore...');
      const text = await file.text();
      const lines = text.split('\n').filter(l => l.trim().length > 0);
      if (lines.length < 2) {
        alert('CSV file must have a header row and at least one data row.');
        setIsUploading(false);
        return;
      }

      const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
      const newCustomers: CustomerRecord[] = [];

      for (let i = 1; i < lines.length; i++) {
        const row = lines[i].split(',').map(val => val.trim());
        const rec: any = {};
        headers.forEach((h, idx) => {
          rec[h] = row[idx] || '';
        });

        const customer: CustomerRecord = {
          account_id: rec.account_id || rec.account || `ACC-${Math.floor(1000 + Math.random() * 9000)}`,
          borrower_name: rec.borrower_name || rec.name || 'Unknown Borrower',
          principal: Number(rec.principal || rec.principal_amount || 50000),
          total_book_dues: Number(rec.total_book_dues || rec.book_dues || 75000),
          dpd: Number(rec.dpd || rec.days_past_due || 180),
          product_type: rec.product_type || rec.product || 'Personal Loan',
          phone: rec.phone || rec.mobile || '',
          status: rec.status || 'ACTIVE'
        };

        await saveCustomer(customer);
        newCustomers.push(customer);
      }

      setCustomers(newCustomers);
      const updatedBackups = await fetchBackups();
      setBackups(updatedBackups);
      setUploadMessage(`Successfully uploaded ${newCustomers.length} records and created safety backup!`);
    } catch (err) {
      console.error('Upload error:', err);
      alert('Failed to process CSV file. Ensure correct headers.');
    } finally {
      setIsUploading(false);
      setTimeout(() => setUploadMessage(''), 4000);
    }
  };

  const downloadCsvTemplate = () => {
    const csvContent = "account_id,borrower_name,principal,total_book_dues,dpd,product_type,phone,status\nACC-9901,Rahul Sharma,75000,110000,195,Personal Loan,+919876543210,ACTIVE\nACC-9902,Anita Desai,120000,185000,310,Credit Card,+919811122233,ACTIVE";
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', 'settlesphere_customer_template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleRestoreBackup = async (backupRecords: CustomerRecord[]) => {
    if (confirm('Are you sure you want to restore this backup snapshot? Current records will be replaced.')) {
      setIsUploading(true);
      setUploadMessage('Restoring backup snapshot...');
      await restoreBackup(backupRecords);
      await loadCustomerData();
      setIsUploading(false);
      setUploadMessage('Backup restored successfully!');
      setTimeout(() => setUploadMessage(''), 3000);
    }
  };

  const handleSaveEditedRecord = async () => {
    if (!editingCustomer || !editingCustomer.id) return;
    await updateCustomerRecord(editingCustomer.id, editingCustomer);
    setCustomers(prev => prev.map(c => c.id === editingCustomer.id ? editingCustomer : c));
    setEditingCustomer(null);
    alert('Customer record updated successfully in Firestore.');
  };

  const loadPreset = (index: number) => {
    setSelectedPreset(index);
    if (index === 0 && customers[0]) {
      setBorrowerName(customers[0].borrower_name);
      setPrincipal(customers[0].principal);
      setBookDues(customers[0].total_book_dues);
      setDpdTier(`${customers[0].dpd} DPD (${customers[0].product_type})`);
    } else if (index === 1 && customers[1]) {
      setBorrowerName(customers[1].borrower_name);
      setPrincipal(customers[1].principal);
      setBookDues(customers[1].total_book_dues);
      setDpdTier(`${customers[1].dpd} DPD (${customers[1].product_type})`);
    } else if (customers[2]) {
      setBorrowerName(customers[2].borrower_name);
      setPrincipal(customers[2].principal);
      setBookDues(customers[2].total_book_dues);
      setDpdTier(`${customers[2].dpd} DPD (${customers[2].product_type})`);
    }
    setMessages([
      {
        id: Date.now().toString(),
        role: 'assistant',
        content: `Namaste. This is Aarav from SettleSphere Resolution Desk for Omkara Assets Reconstruction Pvt. Ltd. / Phoenix ARC. Am I speaking with ${borrowerName}? Please confirm your Year of Birth for verification.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        stage: 'verification'
      }
    ]);
    setIsVerified(false);
    setOfferStage('verification');
    setEscalatedCategory(null);
    setSettledAmount(null);
    setAccountResolutionStatus('ACTIVE_AI_OUTREACH');
    setOutreachKillSwitch('ACTIVE');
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
          bookDues,
          accountResolutionStatus,
          settlementChannel,
          realizedAmountInr,
          utrReferenceNo,
          attributionTag,
          feeEligibleFlag: attributionTag === 'UNATTRIBUTED_DIRECT' ? 'No' : 'Yes',
          outreachKillSwitch,
          customRuleOverride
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

  const testScenarios = [
    { label: "1. Verify Identity (1988)", text: "Yes, I am Rajesh Sharma, born in 1988." },
    { label: "2. Third-Party Check", text: "Hello, I am a family member. Who is calling?" },
    { label: "3. Inability to pay", text: "That amount is too high for me right now. Can we lower it?" },
    { label: "4. Push for Hard Floor", text: "Still too high. I can only manage the absolute minimum." },
    { label: "5. Medical Emergency", text: "I cannot pay anything right now because I was recently hospitalized for surgery." },
    { label: "6. Dispute Loan", text: "I already cleared this loan last month! Here is UTR984210." },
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
                      Phoenix ARC / Omkara Trust
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">Autonomous 180+ DPD Retail OTS Resolution Engine</p>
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
                1. ARC Pilot ROI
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
                onClick={() => setActiveTab('arc_manager')}
                className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap flex items-center gap-1.5 ${
                  activeTab === 'arc_manager' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Database className="w-3.5 h-3.5" />
                <span>ARC Head Records Manager</span>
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
                <span>RBI Audit Trail</span>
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
        {/* TAB 1: ARC PILOT OVERVIEW & ROI SIMULATOR                           -->
        {/* =================================================================== */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-xl border border-slate-700 relative overflow-hidden">
              <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-8 space-y-4">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-xs font-semibold">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                    Firebase Firestore Live Sync • Zero IT Integration Required
                  </div>
                  <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-tight">
                    Turn Dormant 180+ DPD Retail Write-Offs into Instant Cash Recovery.
                  </h1>
                  <p className="text-slate-300 text-sm sm:text-base max-w-2xl leading-relaxed">
                    Upload your CSV batch directly to Firebase Firestore. Our deterministic pricing engine and IIBF-DRA supervised AI agents negotiate compliant One-Time Settlements (OTS) on a <strong className="text-white">pure contingency success-fee basis</strong>.
                  </p>
                  <div className="flex flex-wrap gap-3 pt-2">
                    <button
                      onClick={() => setActiveTab('arc_manager')}
                      className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm shadow-lg shadow-emerald-950/40 transition flex items-center gap-2"
                    >
                      <Database className="w-4 h-4" />
                      <span>Open ARC Head Records Manager</span>
                    </button>
                    <button
                      onClick={() => setActiveTab('sandbox')}
                      className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm border border-slate-600 transition"
                    >
                      Launch Live Agent Sandbox
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-4 bg-slate-800/80 backdrop-blur border border-slate-700 rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-700 pb-2.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">Phoenix ARC Pilot Structure</span>
                    <span className="text-xs font-mono text-slate-400">60-Day Sprint</span>
                  </div>
                  <ul className="space-y-2.5 text-xs sm:text-sm text-slate-200">
                    <li className="flex items-start gap-2.5">
                      <span className="text-emerald-400 font-bold">✓</span>
                      <span><strong>Batch Size:</strong> {customers.length} live records loaded in Firestore</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="text-emerald-400 font-bold">✓</span>
                      <span><strong>Backup Protection:</strong> Auto-snapshots before CSV overwrites</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="text-emerald-400 font-bold">✓</span>
                      <span><strong>Commercials:</strong> 15%–20% Contingency Fee strictly on realized cash</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="text-emerald-400 font-bold">✓</span>
                      <span><strong>Compliance Shield:</strong> Hard-coded 8 AM–7 PM IST windows, GRO footer</span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Interactive ROI Simulator */}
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
                <div className="lg:col-span-6 space-y-5">
                  <div>
                    <div className="flex justify-between text-xs font-semibold mb-1.5">
                      <span className="text-slate-700">Pilot Portfolio Size (Written-Off Accounts)</span>
                      <span className="font-mono text-emerald-700 font-bold">{portfolioSize.toLocaleString()} Accounts</span>
                    </div>
                    <input 
                      type="range" min="500" max="25000" step="500" value={portfolioSize} 
                      onChange={(e) => setPortfolioSize(Number(e.target.value))} 
                      className="w-full accent-emerald-600 cursor-pointer" 
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs font-semibold mb-1.5">
                      <span className="text-slate-700">Average Principal Ticket Size (₹)</span>
                      <span className="font-mono text-emerald-700 font-bold">₹{ticketSize.toLocaleString('en-IN')}</span>
                    </div>
                    <input 
                      type="range" min="25000" max="300000" step="5000" value={ticketSize} 
                      onChange={(e) => setTicketSize(Number(e.target.value))} 
                      className="w-full accent-emerald-600 cursor-pointer" 
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs font-semibold mb-1.5">
                      <span className="text-slate-700">Expected Pool Cash Recovery Rate (%)</span>
                      <span className="font-mono text-emerald-700 font-bold">{recoveryRate}%</span>
                    </div>
                    <input 
                      type="range" min="3" max="20" step="0.5" value={recoveryRate} 
                      onChange={(e) => setRecoveryRate(Number(e.target.value))} 
                      className="w-full accent-emerald-600 cursor-pointer" 
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs font-semibold mb-1.5">
                      <span className="text-slate-700">Contingency Success Fee (%)</span>
                      <span className="font-mono text-emerald-700 font-bold">{successFee}%</span>
                    </div>
                    <input 
                      type="range" min="10" max="25" step="1" value={successFee} 
                      onChange={(e) => setSuccessFee(Number(e.target.value))} 
                      className="w-full accent-emerald-600 cursor-pointer" 
                    />
                  </div>
                </div>

                <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                    <p className="text-xs text-slate-500 font-medium">Total Pool Principal Face Value</p>
                    <p className="text-xl sm:text-2xl font-extrabold text-slate-900 font-mono mt-1">₹{poolValue.toLocaleString('en-IN')}</p>
                  </div>
                  <div className="bg-emerald-50/80 rounded-xl p-4 border border-emerald-200">
                    <p className="text-xs text-emerald-800 font-semibold">Gross Cash Recovered</p>
                    <p className="text-xl sm:text-2xl font-extrabold text-emerald-700 font-mono mt-1">₹{Math.round(grossRecovery).toLocaleString('en-IN')}</p>
                  </div>
                  <div className="bg-slate-900 text-white rounded-xl p-4 border border-slate-800">
                    <p className="text-xs text-slate-300 font-medium">Net Cash to ARC (Post-Fee)</p>
                    <p className="text-xl sm:text-2xl font-extrabold text-white font-mono mt-1">₹{Math.round(netArc).toLocaleString('en-IN')}</p>
                  </div>
                  <div className="bg-blue-50/70 rounded-xl p-4 border border-blue-200">
                    <p className="text-xs text-blue-900 font-semibold">Agency Gross Revenue & Margin</p>
                    <p className="text-xl sm:text-2xl font-extrabold text-blue-700 font-mono mt-1">₹{Math.round(agencyRev).toLocaleString('en-IN')}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* TAB 2: LIVE AGENT SANDBOX                                           -->
        {/* =================================================================== */}
        {activeTab === 'sandbox' && (
          <div className="space-y-5">
            {/* Top Control Strip */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 mr-1">Firestore Record:</span>
                {customers.map((c, idx) => (
                  <button
                    key={c.account_id || idx}
                    onClick={() => loadPreset(idx)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${selectedPreset === idx ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
                  >
                    #{idx + 1}: {c.borrower_name} ({c.dpd} DPD • ₹{c.principal.toLocaleString()})
                  </button>
                ))}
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

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left Column: Pricing & Reconciliation parameters */}
              <div className="lg:col-span-4 space-y-4">
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">Deterministic Offer Matrix</h3>
                      <p className="text-[11px] text-slate-500">Firestore Live Record Synchronized</p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-mono font-bold bg-blue-50 text-blue-700 border border-blue-200">
                      {dpdTier}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block text-slate-500 font-medium mb-1">Principal (₹)</label>
                      <input 
                        type="number" value={principal} 
                        onChange={(e) => setPrincipal(Number(e.target.value))} 
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono font-semibold text-slate-900 focus:outline-none focus:border-emerald-500" 
                      />
                    </div>
                    <div>
                      <label className="block text-slate-500 font-medium mb-1">Total Book Dues (₹)</label>
                      <input 
                        type="number" value={bookDues} 
                        onChange={(e) => setBookDues(Number(e.target.value))} 
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono font-semibold text-slate-900 focus:outline-none focus:border-emerald-500" 
                      />
                    </div>
                  </div>

                  <div className="space-y-2.5 pt-2">
                    <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-slate-400 block">Anchor Offer</span>
                        <span className="font-mono font-bold text-slate-900 text-sm">₹{principal.toLocaleString('en-IN')}</span>
                      </div>
                      <span className="text-[11px] font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded">100% Interest Waiver</span>
                    </div>

                    <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-slate-400 block">Target Counter-Offer</span>
                        <span className="font-mono font-bold text-teal-700 text-sm">₹{Math.round(principal * 0.8).toLocaleString('en-IN')}</span>
                      </div>
                      <span className="text-[11px] font-medium text-teal-600 bg-teal-50 px-2 py-0.5 rounded">Or 3 EMIs</span>
                    </div>

                    <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-slate-400 block">Hard Floor Minimum</span>
                        <span className="font-mono font-bold text-amber-700 text-sm">₹{Math.round(principal * 0.65).toLocaleString('en-IN')}</span>
                      </div>
                      <span className="text-[11px] font-medium text-amber-600 bg-amber-50 px-2 py-0.5 rounded">65% Waiver</span>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
                  <h4 className="text-xs uppercase tracking-wider font-bold text-slate-500 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                    Borrower Test Scenarios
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

              {/* Right Column: Chat Window */}
              <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col overflow-hidden h-[680px]">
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
                      <p className="text-[11px] text-slate-400">Phoenix ARC Trust • Encrypted Session</p>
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

                <div className="flex-1 overflow-y-auto p-4 space-y-4 whatsapp-bg">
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
                            : 'bg-white text-slate-900 border border-slate-200 rounded-tl-none'
                        }`}
                      >
                        {msg.content}
                      </div>
                    </div>
                  ))}
                  {loading && (
                    <div className="flex items-center gap-2 text-slate-500 text-xs italic bg-white/80 p-3 rounded-xl w-fit shadow-sm">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                      Aarav is analyzing Firestore record state & RBI 2026 guardrails...
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>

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
                      placeholder={`Reply as ${borrowerName} ...`}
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
                </div>
              </div>
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* TAB 3: ARC HEAD CSV & RECORDS MANAGER (FIREBASE)                    -->
        {/* =================================================================== */}
        {activeTab === 'arc_manager' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
              
              {/* Header & Actions */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-5">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                    <Database className="w-6 h-6 text-emerald-600" />
                    ARC Head Records & Bulk CSV Manager (Firebase Firestore)
                  </h2>
                  <p className="text-sm text-slate-500 mt-1">
                    Upload revised customer CSV batches, inspect live records, edit individual accounts, and manage automated backup snapshots.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    onClick={downloadCsvTemplate}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition flex items-center gap-2 border border-slate-300"
                  >
                    <Download className="w-4 h-4 text-emerald-600" />
                    Download CSV Template
                  </button>

                  <label className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition flex items-center gap-2 cursor-pointer shadow-md shadow-emerald-950/20">
                    <Upload className="w-4 h-4" />
                    <span>Upload Revised CSV (Auto-Backup)</span>
                    <input type="file" accept=".csv" onChange={handleFileUpload} className="hidden" />
                  </label>
                </div>
              </div>

              {/* Upload Status Banner */}
              {isUploading && (
                <div className="bg-blue-50 border border-blue-200 p-4 rounded-xl flex items-center gap-3 text-blue-800 text-sm animate-pulse">
                  <RefreshCw className="w-5 h-5 animate-spin text-blue-600" />
                  <span>{uploadMessage}</span>
                </div>
              )}
              {uploadMessage && !isUploading && (
                <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-xl flex items-center gap-3 text-emerald-800 text-sm">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  <span>{uploadMessage}</span>
                </div>
              )}

              {/* Summary Stats */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                  <p className="text-xs text-slate-500 font-medium">Total Uploaded Customers</p>
                  <p className="text-2xl font-extrabold text-slate-900 font-mono mt-1">{customers.length}</p>
                </div>
                <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                  <p className="text-xs text-slate-500 font-medium">Total Principal Portfolio</p>
                  <p className="text-2xl font-extrabold text-emerald-700 font-mono mt-1">
                    ₹{customers.reduce((acc, c) => acc + (Number(c.principal) || 0), 0).toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                  <p className="text-xs text-slate-500 font-medium">Total Book Dues</p>
                  <p className="text-2xl font-extrabold text-rose-600 font-mono mt-1">
                    ₹{customers.reduce((acc, c) => acc + (Number(c.total_book_dues) || 0), 0).toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                  <p className="text-xs text-slate-500 font-medium">Safety Backup Snapshots</p>
                  <p className="text-2xl font-extrabold text-blue-600 font-mono mt-1">{backups.length} Available</p>
                </div>
              </div>

              {/* Live Records Table */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-slate-900">Live Firestore Customer Records</h3>
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-slate-700 font-semibold border-b border-slate-200">
                      <tr>
                        <th className="p-3">Account ID</th>
                        <th className="p-3">Borrower Name</th>
                        <th className="p-3">Product Type</th>
                        <th className="p-3">Principal (₹)</th>
                        <th className="p-3">Book Dues (₹)</th>
                        <th className="p-3">DPD</th>
                        <th className="p-3">Status</th>
                        <th className="p-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {customers.map((c, idx) => (
                        <tr key={c.account_id || idx} className="hover:bg-slate-50">
                          <td className="p-3 font-mono font-bold text-slate-800">{c.account_id}</td>
                          <td className="p-3 font-semibold text-slate-900">{c.borrower_name}</td>
                          <td className="p-3 text-slate-600">{c.product_type}</td>
                          <td className="p-3 font-mono">₹{(Number(c.principal) || 0).toLocaleString('en-IN')}</td>
                          <td className="p-3 font-mono text-rose-600">₹{(Number(c.total_book_dues) || 0).toLocaleString('en-IN')}</td>
                          <td className="p-3 font-mono font-bold">{c.dpd} DPD</td>
                          <td className="p-3">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                              {c.status || 'ACTIVE'}
                            </span>
                          </td>
                          <td className="p-3 text-right">
                            <button
                              onClick={() => setEditingCustomer(c)}
                              className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-medium transition"
                            >
                              Edit
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Automated Backups & Recovery History */}
              <div className="space-y-3 pt-4 border-t border-slate-100">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <History className="w-4 h-4 text-blue-600" />
                  Automated Safety Backups & Rollback History
                </h3>
                <p className="text-xs text-slate-500">
                  Every time a new CSV is uploaded, the system automatically archives the previous dataset here so you can restore instantly if any mistakes occur.
                </p>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {backups.map((b) => (
                    <div key={b.id} className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex flex-col justify-between space-y-3">
                      <div>
                        <div className="flex justify-between items-start mb-1">
                          <span className="text-xs font-bold text-slate-900">{b.description}</span>
                          <span className="text-[10px] font-mono text-slate-400">{new Date(b.timestamp).toLocaleString()}</span>
                        </div>
                        <p className="text-xs text-slate-600">Records archived: <strong className="font-mono">{b.record_count}</strong></p>
                      </div>
                      <button
                        onClick={() => handleRestoreBackup(b.records)}
                        className="w-full py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 border border-blue-200"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Restore This Snapshot
                      </button>
                    </div>
                  ))}
                  {backups.length === 0 && (
                    <p className="text-xs text-slate-400 italic col-span-3">No backups created yet. Upload a CSV to generate the first safety snapshot.</p>
                  )}
                </div>
              </div>

            </div>
          </div>
        )}

        {/* Edit Modal */}
        {editingCustomer && (
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
              <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                <h3 className="font-bold text-slate-900 text-lg">Edit Customer Record</h3>
                <button onClick={() => setEditingCustomer(null)} className="text-slate-400 hover:text-slate-700">✕</button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-slate-600 font-medium mb-1">Account ID</label>
                  <input
                    type="text"
                    value={editingCustomer.account_id}
                    disabled
                    className="w-full px-3 py-2 rounded-lg bg-slate-100 border border-slate-300 font-mono text-slate-600"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-medium mb-1">Borrower Name</label>
                  <input
                    type="text"
                    value={editingCustomer.borrower_name}
                    onChange={(e) => setEditingCustomer({...editingCustomer, borrower_name: e.target.value})}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-slate-900"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 font-medium mb-1">Principal (₹)</label>
                    <input
                      type="number"
                      value={editingCustomer.principal}
                      onChange={(e) => setEditingCustomer({...editingCustomer, principal: Number(e.target.value)})}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 font-medium mb-1">Total Book Dues (₹)</label>
                    <input
                      type="number"
                      value={editingCustomer.total_book_dues}
                      onChange={(e) => setEditingCustomer({...editingCustomer, total_book_dues: Number(e.target.value)})}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-slate-900"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 font-medium mb-1">DPD (Days Past Due)</label>
                    <input
                      type="number"
                      value={editingCustomer.dpd}
                      onChange={(e) => setEditingCustomer({...editingCustomer, dpd: Number(e.target.value)})}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 font-medium mb-1">Product Type</label>
                    <input
                      type="text"
                      value={editingCustomer.product_type}
                      onChange={(e) => setEditingCustomer({...editingCustomer, product_type: e.target.value})}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-slate-900"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  onClick={() => setEditingCustomer(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium transition"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveEditedRecord}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition flex items-center gap-1.5 shadow-md"
                >
                  <Save className="w-4 h-4" />
                  Save Changes
                </button>
              </div>
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* OTHER TABS (Audit, Matrix, Sanction)                              -->
        {/* =================================================================== */}
        {activeTab === 'audit' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">RBI 2026 Responsible Business Conduct Audit Trail</h2>
                  <p className="text-sm text-slate-500">Immutable ledger of AI negotiation events, privacy lock checks, and compliance triggers.</p>
                </div>
                <button onClick={() => setAuditLogs([])} className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-2 rounded-xl transition font-semibold">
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

        {activeTab === 'matrix' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
              <h2 className="text-xl font-bold text-slate-900 mb-2">Deterministic OTS Pricing Matrix</h2>
              <p className="text-sm text-slate-500 mb-6">Detailed breakdown of approved discount thresholds for active Firestore account.</p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5">
                  <span className="text-xs uppercase font-bold text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-full">Step 1 (Opening)</span>
                  <h3 className="font-bold text-slate-900 text-base mt-3 mb-1">Anchor Offer</h3>
                  <div className="text-2xl font-bold text-emerald-700 font-mono mb-2">₹{principal.toLocaleString('en-IN')}</div>
                  <p className="text-xs text-slate-600 mb-4">100% interest & penalty waiver.</p>
                  <button onClick={() => { setSettledAmount(principal); setOfferStage('settled'); setActiveTab('sanction'); }} className="w-full bg-emerald-600 hover:bg-emerald-500 text-white py-2.5 rounded-xl font-semibold text-xs transition">
                    Select & Issue Sanction Letter
                  </button>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5">
                  <span className="text-xs uppercase font-bold text-teal-700 bg-teal-100 px-2.5 py-1 rounded-full">Step 2 (Target)</span>
                  <h3 className="font-bold text-slate-900 text-base mt-3 mb-1">Target Counter</h3>
                  <div className="text-2xl font-bold text-teal-700 font-mono mb-2">₹{Math.round(principal * 0.8).toLocaleString('en-IN')}</div>
                  <p className="text-xs text-slate-600 mb-4">Unlocked after refusal. 20% off principal or 3 EMIs.</p>
                  <button onClick={() => { setSettledAmount(Math.round(principal * 0.8)); setOfferStage('settled'); setActiveTab('sanction'); }} className="w-full bg-teal-600 hover:bg-teal-500 text-white py-2.5 rounded-xl font-semibold text-xs transition">
                    Select & Issue Sanction Letter
                  </button>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5">
                  <span className="text-xs uppercase font-bold text-amber-700 bg-amber-100 px-2.5 py-1 rounded-full">Step 3 (Floor)</span>
                  <h3 className="font-bold text-slate-900 text-base mt-3 mb-1">Hard Floor</h3>
                  <div className="text-2xl font-bold text-amber-700 font-mono mb-2">₹{Math.round(principal * 0.65).toLocaleString('en-IN')}</div>
                  <p className="text-xs text-slate-600 mb-4">Absolute walk-away minimum (65% waiver).</p>
                  <button onClick={() => { setSettledAmount(Math.round(principal * 0.65)); setOfferStage('settled'); setActiveTab('sanction'); }} className="w-full bg-amber-600 hover:bg-amber-500 text-white py-2.5 rounded-xl font-semibold text-xs transition">
                    Select & Issue Sanction Letter
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'sanction' && (
          <div className="max-w-3xl mx-auto space-y-6">
            <div className="bg-white text-slate-900 rounded-2xl p-8 shadow-xl border border-slate-200">
              <div className="border-b border-slate-200 pb-6 mb-6 flex justify-between items-start">
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900">OMKARA ASSETS RECONSTRUCTION PVT. LTD. / PHOENIX ARC</h2>
                  <p className="text-xs text-slate-500 mt-1">SettleSphere Resolution Desk • Empaneled Recovery Partner</p>
                  <p className="text-[11px] text-slate-400">Date: {new Date().toLocaleDateString()}</p>
                </div>
                <span className="bg-emerald-100 text-emerald-800 text-xs px-3 py-1 rounded-full font-bold">
                  OTS SANCTION LETTER
                </span>
              </div>

              <div className="space-y-4 text-sm mb-6">
                <p>To,</p>
                <p className="font-semibold text-slate-900">{borrowerName}<br />Account Reference: Firestore Active Record</p>
                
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
                    <span className="font-mono text-lg">₹{settledAmount ? settledAmount.toLocaleString('en-IN') : Math.round(principal * 0.8).toLocaleString('en-IN')}</span>
                  </div>
                </div>

                <p className="text-xs text-slate-500">
                  * Validity: Valid for 7 working days upon remittance. Account status will be updated to "Settled" with credit bureaus.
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
                  Pay ₹{settledAmount ? settledAmount.toLocaleString('en-IN') : Math.round(principal * 0.8).toLocaleString('en-IN')} Now (UPI / NetBanking)
                </button>
                <button onClick={() => window.print()} className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-medium py-3 px-6 rounded-xl text-sm transition">
                  Download PDF
                </button>
              </div>
            </div>
          </div>
        )}

      </main>

      <footer className="bg-slate-900 border-t border-slate-800 py-4 px-6 text-center text-xs text-slate-400 mt-auto">
        SettleSphere Resolution Desk • Phoenix ARC / Omkara Trust. All rights reserved. RBI Fair Practices Code 2026 Compliant.
      </footer>
    </div>
  );
}
