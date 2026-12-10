import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, doc, setDoc, updateDoc, deleteDoc, addDoc } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId || '(default)');

export interface CustomerRecord {
  id?: string;
  account_id: string;
  borrower_name: string;
  principal: number;
  total_book_dues: number;
  dpd: number;
  product_type: string;
  phone?: string;
  year_of_birth?: number;
  status?: string;
  updated_at?: string;
}

const LOCAL_STORAGE_KEY = 'settlesphere_customers_fallback';
const LOCAL_BACKUP_KEY = 'settlesphere_backups_fallback';

export async function fetchCustomers(): Promise<CustomerRecord[]> {
  try {
    const querySnapshot = await getDocs(collection(db, 'customers'));
    const records: CustomerRecord[] = [];
    querySnapshot.forEach((docSnap) => {
      records.push({ id: docSnap.id, ...docSnap.data() } as CustomerRecord);
    });
    if (records.length > 0) {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(records));
      return records;
    }
    // Fallback to local storage if empty
    const local = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (local) {
      return JSON.parse(local);
    }
    return [];
  } catch (err) {
    console.warn('Firestore fetch failed, using localStorage fallback:', err);
    const local = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (local) {
      return JSON.parse(local);
    }
    return [
      { account_id: 'ACC-9842', borrower_name: 'Rajesh Sharma', principal: 85000, total_book_dues: 128500, dpd: 210, product_type: 'Personal Loan', phone: '+919876543210', status: 'ACTIVE' },
      { account_id: 'ACC-5521', borrower_name: 'Pooja Mehta', principal: 140000, total_book_dues: 215000, dpd: 480, product_type: 'Credit Card', phone: '+919811223344', status: 'ACTIVE' },
      { account_id: 'ACC-7783', borrower_name: 'Vikram Singh', principal: 42000, total_book_dues: 78000, dpd: 810, product_type: 'Consumer Durable', phone: '+919988776655', status: 'HARDSHIP' }
    ];
  }
}

export async function saveCustomer(record: CustomerRecord) {
  try {
    const docId = record.account_id || doc(collection(db, 'customers')).id;
    await setDoc(doc(db, 'customers', docId), {
      ...record,
      updated_at: new Date().toISOString()
    }, { merge: true });
  } catch (err) {
    console.warn('Firestore save failed:', err);
  }
  // Always update local cache
  const current = await fetchCustomers();
  const index = current.findIndex(c => c.account_id === record.account_id);
  if (index >= 0) {
    current[index] = record;
  } else {
    current.push(record);
  }
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(current));
}

export async function updateCustomerRecord(id: string, data: Partial<CustomerRecord>) {
  try {
    await updateDoc(doc(db, 'customers', id), {
      ...data,
      updated_at: new Date().toISOString()
    });
  } catch (err) {
    console.warn('Firestore update failed:', err);
  }
}

export async function createBackupSnapshot(records: CustomerRecord[], description: string) {
  try {
    await addDoc(collection(db, 'backups'), {
      description,
      timestamp: new Date().toISOString(),
      record_count: records.length,
      records: records
    });
  } catch (err) {
    console.warn('Firestore backup failed:', err);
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
    console.warn('Firestore fetch backups failed:', err);
  }
  return JSON.parse(localStorage.getItem(LOCAL_BACKUP_KEY) || '[]');
}

export async function restoreBackup(records: CustomerRecord[]) {
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(records));
  for (const rec of records) {
    await saveCustomer(rec);
  }
}
