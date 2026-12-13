export interface FirestoreEnv {
  FIREBASE_PROJECT_ID?: string;
  FIREBASE_DATABASE_ID?: string;
  FIREBASE_API_KEY?: string;
  FIRESTORE_BEARER_TOKEN?: string;
}

interface CacheItem {
  data: any;
  timestamp: number;
}

const memoryCache = new Map<string, CacheItem>();
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

export async function fetchFirestoreDocument(
  env: FirestoreEnv,
  collection: string,
  documentId: string
): Promise<any | null> {
  const projectId = env.FIREBASE_PROJECT_ID || (typeof process !== 'undefined' ? process.env.FIREBASE_PROJECT_ID : undefined) || 'athletic-shade-bg33w';
  const databaseId = env.FIREBASE_DATABASE_ID || (typeof process !== 'undefined' ? process.env.FIREBASE_DATABASE_ID : undefined) || (projectId === 'athletic-shade-bg33w' ? 'ai-studio-settlesphereaide-1e8230c9-2876-418d-9011-a4f96252e395' : '(default)');
  const apiKey = env.FIREBASE_API_KEY || (typeof process !== 'undefined' ? process.env.FIREBASE_API_KEY : undefined);
  const bearerToken = env.FIRESTORE_BEARER_TOKEN || (typeof process !== 'undefined' ? process.env.FIRESTORE_BEARER_TOKEN : undefined);

  if (!projectId) {
    return null;
  }

  const cacheKey = `${collection}/${documentId}`;
  const cached = memoryCache.get(cacheKey);
  const now = Date.now();
  if (cached && now - cached.timestamp < CACHE_TTL_MS) {
    return cached.data;
  }

  try {
    let url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${encodeURIComponent(databaseId)}/documents/${collection}/${documentId}`;
    if (apiKey) {
      url += `?key=${encodeURIComponent(apiKey)}`;
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (bearerToken) {
      headers['Authorization'] = `Bearer ${bearerToken}`;
    }

    const response = await fetch(url, {
      method: 'GET',
      headers,
    });

    if (!response.ok) {
      console.warn(`Firestore REST fetch failed for ${collection}/${documentId}: ${response.status}`);
      return null;
    }

    const json: any = await response.json();
    const parsed = parseFirestoreDocument(json);

    memoryCache.set(cacheKey, { data: parsed, timestamp: now });
    return parsed;
  } catch (err) {
    console.error('Firestore REST client error:', err);
    return null;
  }
}

export async function upsertFirestoreDocument(
  env: FirestoreEnv,
  collection: string,
  documentId: string,
  fieldsData: Record<string, any>
): Promise<boolean> {
  const projectId = env.FIREBASE_PROJECT_ID || (typeof process !== 'undefined' ? process.env.FIREBASE_PROJECT_ID : undefined) || 'athletic-shade-bg33w';
  const databaseId = env.FIREBASE_DATABASE_ID || (typeof process !== 'undefined' ? process.env.FIREBASE_DATABASE_ID : undefined) || (projectId === 'athletic-shade-bg33w' ? 'ai-studio-settlesphereaide-1e8230c9-2876-418d-9011-a4f96252e395' : '(default)');
  const apiKey = env.FIREBASE_API_KEY || (typeof process !== 'undefined' ? process.env.FIREBASE_API_KEY : undefined);
  const bearerToken = env.FIRESTORE_BEARER_TOKEN || (typeof process !== 'undefined' ? process.env.FIRESTORE_BEARER_TOKEN : undefined);

  if (!projectId) return false;

  try {
    let url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${encodeURIComponent(databaseId)}/documents/${collection}/${documentId}`;
    if (apiKey) {
      url += `?key=${encodeURIComponent(apiKey)}`;
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (bearerToken) {
      headers['Authorization'] = `Bearer ${bearerToken}`;
    }

    const firestoreFields = serializeToFirestoreFields(fieldsData);

    const response = await fetch(url, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ fields: firestoreFields }),
    });

    if (response.ok) {
      memoryCache.delete(`${collection}/${documentId}`);
      return true;
    }
    return false;
  } catch (err) {
    console.error('Firestore upsert error:', err);
    return false;
  }
}

function parseFirestoreDocument(doc: any): any {
  if (!doc || !doc.fields) return null;
  const result: Record<string, any> = {};
  for (const [key, val] of Object.entries(doc.fields)) {
    result[key] = parseFirestoreValue(val);
  }
  return result;
}

function parseFirestoreValue(val: any): any {
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return val.booleanValue;
  if ('timestampValue' in val) return val.timestampValue;
  if ('arrayValue' in val) {
    return (val.arrayValue.values || []).map(parseFirestoreValue);
  }
  if ('mapValue' in val) {
    const mapRes: Record<string, any> = {};
    const fields = val.mapValue.fields || {};
    for (const [k, v] of Object.entries(fields)) {
      mapRes[k] = parseFirestoreValue(v);
    }
    return mapRes;
  }
  return null;
}

function serializeToFirestoreFields(data: Record<string, any>): Record<string, any> {
  const fields: Record<string, any> = {};
  for (const [k, v] of Object.entries(data)) {
    fields[k] = serializeValue(v);
  }
  return fields;
}

function serializeValue(val: any): any {
  if (typeof val === 'string') return { stringValue: val };
  if (typeof val === 'number') {
    if (Number.isInteger(val)) return { integerValue: String(val) };
    return { doubleValue: val };
  }
  if (typeof val === 'boolean') return { booleanValue: val };
  if (val === null || val === undefined) return { nullValue: 'NULL_VALUE' };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map(serializeValue) } };
  }
  if (typeof val === 'object') {
    const mapFields: Record<string, any> = {};
    for (const [sk, sv] of Object.entries(val)) {
      mapFields[sk] = serializeValue(sv);
    }
    return { mapValue: { fields: mapFields } };
  }
  return { stringValue: String(val) };
}
