import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, doc, setDoc, updateDoc, deleteDoc, addDoc, writeBatch, onSnapshot } from 'firebase/firestore';
import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId || '(default)');
export const storage = getStorage(app, firebaseConfig.storageBucket || undefined);

export interface AccountRecord {
  id?: string;
  account_id: string;
  borrower_name: string;
  product_type: string;
  dpd: number;
  principal: number;
  total_book_dues: number;
  status: string;
  anchor_offer_inr: number;
  target_offer_inr: number;
  hard_floor_inr: number;
  max_tranches: number;
  min_upfront_inr: number;
  counter_offer_approval_required: 'Yes' | 'No';
  manager_rule_tag: string;
  hardship_category: string;
  hardship_doc_status: string;
  manager_doc_verified: string;
  borrower_response_archetype: string;
  ptp_missed_flag: string;
  followup_set_date_ist: string;
  
  // Sheet 2 Master & Reconciliation fields
  whatsapp_template_id?: string;
  account_resolution_status?: string;
  settlement_channel?: string;
  realized_amount_inr?: number;
  utr_reference_no?: string;
  settlement_date?: string;
  last_ai_touchpoint_date?: string;
  attribution_tag?: string;
  fee_eligible_flag?: string;
  outreach_kill_switch?: string;
  firestore_doc_path?: string;
  gcs_artifact_uri?: string;
  
  // Sheet 3 Daily Log fields
  yesterday_update?: string;
  today_update?: string;
  intent_to_pay_level?: string;
  committed_or_proposed_inr?: number;
  smart_next_action_rule?: string;
  
  updated_at?: string;
}

const LOCAL_STORAGE_KEY = 'settlesphere_30_accounts_v4';
const LOCAL_BACKUP_KEY = 'settlesphere_backups_v4';
const LOCAL_AUDIT_KEY = 'settlesphere_audit_logs_v4';

function parseCsv(text: string): any[] {
  const lines = text.split('\n').filter(l => l.trim().length > 0);
  if (lines.length < 2) return [];
  const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const row = lines[i].split(',').map(v => v.trim());
    const rec: any = {};
    headers.forEach((h, idx) => {
      rec[h] = row[idx] || '';
    });
    if (rec.account_id) {
      rows.push(rec);
    }
  }
  return rows;
}

export async function fetchAccounts(): Promise<AccountRecord[]> {
  try {
    const querySnapshot = await getDocs(collection(db, 'arc_pilots', 'OMKARA-PHOENIX-TRST-04', 'accounts'));
    const records: AccountRecord[] = [];
    querySnapshot.forEach((docSnap) => {
      records.push({ id: docSnap.id, ...docSnap.data() } as AccountRecord);
    });
    if (records.length >= 30) {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(records));
      return records;
    }
  } catch (err) {
    console.warn('Firestore fetchAccounts failed, falling back to local or CSV fetch:', err);
  }

  // Fetch and parse the 3 attached CSVs cojoined to guarantee all 30 accounts (ACC-9842 to ACC-9871)
  try {
    const [res1, res2, res3] = await Promise.all([
      fetch('/assets/aistudio/Sheet1_ARC_Manager_Upload_30_Users-v2_41139034.csv').then(r => r.text()).catch(() => ''),
      fetch('/assets/aistudio/Sheet2_Firebase_Backend_Master_30_Users-v2_87491c0c.csv').then(r => r.text()).catch(() => ''),
      fetch('/assets/aistudio/Sheet3_ARC_Manager_Daily_Log_30_Users-v2__1__1096183f.csv').then(r => r.text()).catch(() => '')
    ]);

    const sheet1Rows = parseCsv(res1);
    const sheet2Rows = parseCsv(res2);
    const sheet3Rows = parseCsv(res3);

    const map = new Map<string, any>();

    // Merge Sheet 1
    sheet1Rows.forEach(r => {
      map.set(r.account_id, {
        account_id: r.account_id,
        borrower_name: r.borrower_name || 'Unknown',
        product_type: r.product_type || 'Personal Loan',
        dpd: Number(r.dpd || 180),
        principal: Number(r.principal || 50000),
        total_book_dues: Number(r.total_book_dues || 75000),
        status: r.status || 'ACTIVE',
        anchor_offer_inr: Number(r.anchor_offer_inr || r.principal || 50000),
        target_offer_inr: Number(r.target_offer_inr || 40000),
        hard_floor_inr: Number(r.hard_floor_inr || 30000),
        max_tranches: Number(r.max_tranches || 3),
        min_upfront_inr: Number(r.min_upfront_inr || 10000),
        counter_offer_approval_required: r.counter_offer_approval_required === 'Yes' ? 'Yes' : 'No',
        manager_rule_tag: r.manager_rule_tag || 'STANDARD',
        hardship_category: r.hardship_category || 'NONE',
        hardship_doc_status: r.hardship_doc_status || 'NOT_APPLICABLE',
        manager_doc_verified: r.manager_doc_verified || 'Pending',
        borrower_response_archetype: r.borrower_response_archetype || 'NEW',
        ptp_missed_flag: r.ptp_missed_flag || 'No',
        followup_set_date_ist: r.followup_set_date_ist || '2026-12-11'
      });
    });

    // Merge Sheet 2
    sheet2Rows.forEach(r => {
      const existing = map.get(r.account_id) || { account_id: r.account_id };
      map.set(r.account_id, {
        ...existing,
        whatsapp_template_id: r.whatsapp_template_id || 'ots_anchor_v2',
        account_resolution_status: r.account_resolution_status || 'ACTIVE_AI_OUTREACH',
        settlement_channel: r.settlement_channel || 'NONE',
        realized_amount_inr: Number(r.realized_amount_inr || 0),
        utr_reference_no: r.utr_reference_no || '',
        settlement_date: r.settlement_date || '',
        attribution_tag: r.attribution_tag || 'UNATTRIBUTED_DIRECT',
        fee_eligible_flag: r.fee_eligible_flag || 'Yes',
        outreach_kill_switch: r.outreach_kill_switch || 'ACTIVE',
        gcs_artifact_uri: r.gcs_artifact_uri || ''
      });
    });

    // Merge Sheet 3
    sheet3Rows.forEach(r => {
      const existing = map.get(r.account_id) || { account_id: r.account_id };
      map.set(r.account_id, {
        ...existing,
        yesterday_update: r.yesterday_update_2026_12_10 || r.yesterday_update || '',
        today_update: r.today_update_2026_12_11 || r.today_update || '',
        intent_to_pay_level: r.intent_to_pay_level || 'Medium',
        committed_or_proposed_inr: Number(r.committed_or_proposed_inr || 0),
        smart_next_action_rule: r.smart_next_action_rule || 'Follow up within 24h'
      });
    });

    const combined: AccountRecord[] = Array.from(map.values());
    if (combined.length > 0) {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(combined));
      
      // Idempotent upsert via writeBatch
      try {
        const batch = writeBatch(db);
        for (const acc of combined) {
          const docRef = doc(db, 'arc_pilots', 'OMKARA-PHOENIX-TRST-04', 'accounts', acc.account_id);
          batch.set(docRef, { ...acc, updated_at: new Date().toISOString() }, { merge: true });
        }
        await batch.commit();
      } catch (batchErr) {
        console.warn('Batch write to Firestore failed:', batchErr);
      }
      return combined;
    }
  } catch (err) {
    console.warn('CSV parsing and full ingestion fallback failed:', err);
  }

  const local = localStorage.getItem(LOCAL_STORAGE_KEY);
  if (local) {
    return JSON.parse(local);
  }
  return [];
}

export async function saveAccount(record: AccountRecord) {
  try {
    const docId = record.account_id;
    await setDoc(doc(db, 'arc_pilots', 'OMKARA-PHOENIX-TRST-04', 'accounts', docId), {
      ...record,
      updated_at: new Date().toISOString()
    }, { merge: true });
  } catch (err) {
    console.warn('Firestore saveAccount failed:', err);
  }
  const current = await fetchAccounts();
  const index = current.findIndex(c => c.account_id === record.account_id);
  if (index >= 0) {
    current[index] = record;
  } else {
    current.push(record);
  }
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(current));
}

export async function updateAccountRecord(id: string, data: Partial<AccountRecord>) {
  try {
    await setDoc(doc(db, 'arc_pilots', 'OMKARA-PHOENIX-TRST-04', 'accounts', id), {
      ...data,
      updated_at: new Date().toISOString()
    }, { merge: true });
  } catch (err) {
    console.warn('Firestore updateAccountRecord failed:', err);
  }
}

export async function logAuditTrail(event: string, type: 'info' | 'success' | 'danger', metadata?: any) {
  const logItem = {
    timestamp: new Date().toISOString(),
    event,
    type,
    metadata: metadata || {}
  };
  try {
    await addDoc(collection(db, 'audit_logs'), logItem);
  } catch (err) {
    console.warn('Audit log write failed:', err);
  }
  const localAudits = JSON.parse(localStorage.getItem(LOCAL_AUDIT_KEY) || '[]');
  localAudits.unshift(logItem);
  localStorage.setItem(LOCAL_AUDIT_KEY, JSON.stringify(localAudits));
}

export async function fetchAuditLogs() {
  try {
    const querySnapshot = await getDocs(collection(db, 'audit_logs'));
    const logs: any[] = [];
    querySnapshot.forEach((docSnap) => {
      logs.push({ id: docSnap.id, ...docSnap.data() });
    });
    if (logs.length > 0) {
      return logs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    }
  } catch (err) {
    console.warn('Fetch audit logs failed:', err);
  }
  return JSON.parse(localStorage.getItem(LOCAL_AUDIT_KEY) || '[]');
}

export async function uploadHardshipDocument(accountId: string, file: File): Promise<string> {
  try {
    const storageRef = ref(storage, `hardship_docs/${accountId}_${file.name}`);
    await uploadBytes(storageRef, file);
    const downloadUrl = await getDownloadURL(storageRef);
    await updateAccountRecord(accountId, {
      hardship_doc_status: 'Verified (GCS Uploaded)',
      gcs_artifact_uri: downloadUrl
    });
    await logAuditTrail(`Hardship document uploaded for ${accountId}`, 'success', { gcs_uri: downloadUrl });
    return downloadUrl;
  } catch (err) {
    console.warn('GCS upload simulation fallback:', err);
    const mockUri = `gs://settlesphere-arc-audit/OMKARA-PHOENIX-TRST-04/${accountId}/${file.name}`;
    await updateAccountRecord(accountId, {
      hardship_doc_status: 'Verified (Simulated GCS)',
      gcs_artifact_uri: mockUri
    });
    return mockUri;
  }
}

export async function createBackupSnapshot(records: AccountRecord[], description: string) {
  try {
    await addDoc(collection(db, 'backups'), {
      description,
      timestamp: new Date().toISOString(),
      record_count: records.length,
      records
    });
  } catch (err) {
    console.warn('Backup snapshot failed:', err);
  }
  const localBackups = JSON.parse(localStorage.getItem(LOCAL_BACKUP_KEY) || '[]');
  localBackups.unshift({
    id: `backup-${Date.now()}`,
    description,
    timestamp: new Date().toISOString(),
    record_count: records.length,
    records
  });
  localStorage.setItem(LOCAL_BACKUP_KEY, JSON.stringify(localBackups));
}

export async function fetchBackups() {
  try {
    const querySnapshot = await getDocs(collection(db, 'backups'));
    const backups: any[] = [];
    querySnapshot.forEach((docSnap) => {
      backups.push({ id: docSnap.id, ...docSnap.data() });
    });
    if (backups.length > 0) {
      return backups.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    }
  } catch (err) {
    console.warn('Fetch backups failed:', err);
  }
  return JSON.parse(localStorage.getItem(LOCAL_BACKUP_KEY) || '[]');
}

export async function restoreBackup(records: AccountRecord[]) {
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(records));
  for (const rec of records) {
    await saveAccount(rec);
  }
  await logAuditTrail('Restored backup snapshot successfully', 'success', { count: records.length });
}

export async function deleteAccountRecord(accountId: string) {
  try {
    await deleteDoc(doc(db, 'arc_pilots', 'OMKARA-PHOENIX-TRST-04', 'accounts', accountId));
  } catch (err) {
    console.warn('Firestore deleteAccountRecord failed:', err);
  }
  const current = JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEY) || '[]');
  const filtered = current.filter((c: AccountRecord) => c.account_id !== accountId);
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(filtered));
  await logAuditTrail(`Deleted / settled account ${accountId}`, 'danger', { account_id: accountId });
}

export function subscribeToAccounts(callback: (accounts: AccountRecord[]) => void) {
  try {
    const colRef = collection(db, 'arc_pilots', 'OMKARA-PHOENIX-TRST-04', 'accounts');
    return onSnapshot(colRef, (querySnapshot) => {
      const records: AccountRecord[] = [];
      querySnapshot.forEach((docSnap) => {
        records.push({ id: docSnap.id, ...docSnap.data() } as AccountRecord);
      });
      if (records.length > 0) {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(records));
        callback(records);
      }
    }, (err) => {
      console.warn('Snapshot listener warning:', err);
    });
  } catch (err) {
    console.warn('subscribeToAccounts setup failed:', err);
    return () => {};
  }
}
