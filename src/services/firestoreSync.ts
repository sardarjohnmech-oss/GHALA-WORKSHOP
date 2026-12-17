import type { User } from 'firebase/auth';
import {
  type Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { ImportedSheetMeta } from '../components/FilterToolbar';
import { OperationType, db, handleFirestoreError } from '../firebase';
import type { EquipmentRecord } from '../types/equipment';

const EQUIPMENT_COLLECTION = 'equipment';
const META_COLLECTION = 'workshopMeta';
const META_DOC_ID = 'current';
const PRIMARY_ADMIN_EMAIL = 'sardarjohnmech@gmail.com';
const BATCH_CHUNK_SIZE = 35;

export interface StoredEquipmentDocMeta {
  docId: string;
  createdBy: string;
  createdAt: Timestamp | unknown;
  record: EquipmentRecord;
}

function hashString(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36).padStart(7, '0');
}

export function toEquipmentDocId(eqptNo: string, fallbackSeed = ''): string {
  const normalized = (eqptNo || fallbackSeed || 'item').trim().toUpperCase();
  const slug = normalized
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 72);
  const digest = hashString(normalized);
  return `eq_${slug || 'item'}_${digest}`;
}

function sanitizeDate(value: string | null | undefined): string {
  if (!value) return '';
  const trimmed = value.trim().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : '';
}

function sanitizeUrl(value: string | undefined): string {
  if (!value) return '';
  const trimmed = value.trim().slice(0, 512);
  return /^https?:\/\/.+$/i.test(trimmed) ? trimmed : '';
}

function clampString(value: string | undefined, maxLength: number, fallback = '-'): string {
  const trimmed = (value || '').trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLength);
}

function toFirestoreEquipmentPayload(
  record: EquipmentRecord,
  uid: string,
  existingMeta?: StoredEquipmentDocMeta
) {
  return {
    sl: clampString(record.sl, 32, '0'),
    no: clampString(record.no, 120, 'UNKNOWN'),
    desc: clampString(record.desc, 240, 'Equipment'),
    loc: clampString(record.loc, 160, 'WORKSHOP'),
    tpi: sanitizeDate(record.tpi),
    mpi: sanitizeDate(record.mpi),
    c1: sanitizeDate(record.c1),
    c2: sanitizeDate(record.c2),
    qr: (record.qr || '').slice(0, 250000),
    link: sanitizeUrl(record.link),
    isPublic: true,
    createdBy: existingMeta?.createdBy || uid,
    updatedBy: uid,
    createdAt: existingMeta?.createdAt ?? serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function fromFirestoreEquipmentDoc(data: Record<string, unknown>): EquipmentRecord {
  return {
    sl: String(data.sl ?? ''),
    no: String(data.no ?? ''),
    desc: String(data.desc ?? ''),
    loc: String(data.loc ?? ''),
    tpi: typeof data.tpi === 'string' && data.tpi ? data.tpi : null,
    mpi: typeof data.mpi === 'string' && data.mpi ? data.mpi : null,
    c1: typeof data.c1 === 'string' && data.c1 ? data.c1 : null,
    c2: typeof data.c2 === 'string' && data.c2 ? data.c2 : null,
    qr: typeof data.qr === 'string' ? data.qr : '',
    link: typeof data.link === 'string' ? data.link : '',
  };
}

function recordsEqual(a: EquipmentRecord, b: EquipmentRecord): boolean {
  return (
    a.sl === b.sl &&
    a.no === b.no &&
    a.desc === b.desc &&
    a.loc === b.loc &&
    (a.tpi || null) === (b.tpi || null) &&
    (a.mpi || null) === (b.mpi || null) &&
    (a.c1 || null) === (b.c1 || null) &&
    (a.c2 || null) === (b.c2 || null) &&
    (a.qr || '') === (b.qr || '') &&
    (a.link || '') === (b.link || '')
  );
}

function sortEquipmentRecords(records: EquipmentRecord[]): EquipmentRecord[] {
  return [...records].sort((a, b) => {
    const na = Number.parseFloat(a.sl);
    const nb = Number.parseFloat(b.sl);
    const bothNumeric = !Number.isNaN(na) && !Number.isNaN(nb);
    if (bothNumeric && na !== nb) return na - nb;
    const slCmp = a.sl.localeCompare(b.sl, undefined, { numeric: true });
    if (slCmp !== 0) return slCmp;
    return a.no.localeCompare(b.no, undefined, { numeric: true });
  });
}

export async function checkUserIsAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL) {
    return true;
  }
  const path = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists() && snap.data()?.role === 'admin';
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code || '')
        : '';
    if (code === 'unavailable') {
      return false;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeToLiveEquipment(
  onData: (
    records: EquipmentRecord[],
    docsMap: Map<string, StoredEquipmentDocMeta>
  ) => void,
  onMeta: (meta: ImportedSheetMeta | null) => void
): () => void {
  const equipmentQuery = query(
    collection(db, EQUIPMENT_COLLECTION),
    where('isPublic', '==', true),
    limit(500)
  );

  const unsubEquipment = onSnapshot(
    equipmentQuery,
    (snapshot) => {
      const docsMap = new Map<string, StoredEquipmentDocMeta>();
      const loaded: EquipmentRecord[] = [];
      for (const docSnap of snapshot.docs) {
        const raw = docSnap.data();
        const record = fromFirestoreEquipmentDoc(raw);
        loaded.push(record);
        docsMap.set(docSnap.id, {
          docId: docSnap.id,
          createdBy: typeof raw.createdBy === 'string' ? raw.createdBy : '',
          createdAt: raw.createdAt,
          record,
        });
      }
      onData(sortEquipmentRecords(loaded), docsMap);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, EQUIPMENT_COLLECTION);
    }
  );

  const metaRef = doc(db, META_COLLECTION, META_DOC_ID);
  const unsubMeta = onSnapshot(
    metaRef,
    (docSnap) => {
      if (!docSnap.exists()) {
        onMeta(null);
        return;
      }
      const data = docSnap.data();
      onMeta({
        fileName: String(data.fileName ?? 'Live Cloud Table'),
        importedAt: String(data.importedAt ?? new Date().toISOString()),
        qrCount: Number(data.qrCount ?? 0),
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, `${META_COLLECTION}/${META_DOC_ID}`);
    }
  );

  return () => {
    unsubEquipment();
    unsubMeta();
  };
}

function buildMetaPayload(
  records: EquipmentRecord[],
  fileName: string,
  uid: string
) {
  return {
    fileName: clampString(fileName, 160, 'Workshop Certificates Table'),
    importedAt: new Date().toISOString().slice(0, 64),
    qrCount: records.filter((r) => Boolean(r.qr)).length,
    recordCount: records.length,
    isPublic: true,
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  };
}

export async function syncEquipmentDatasetToFirestore(
  records: EquipmentRecord[],
  existingDocsMap: Map<string, StoredEquipmentDocMeta>,
  fileName: string,
  uid: string,
  metaExists: boolean
): Promise<{ created: number; updated: number; deleted: number }> {
  const nextById = new Map<string, EquipmentRecord>();
  records.forEach((record, index) => {
    let docId = toEquipmentDocId(record.no, `${record.sl}_${index}`);
    if (nextById.has(docId)) {
      docId = toEquipmentDocId(`${record.no}_${record.sl}_${index}`);
    }
    nextById.set(docId, record);
  });

  type BatchOp =
    | { kind: 'set'; docId: string; record: EquipmentRecord }
    | { kind: 'update'; docId: string; record: EquipmentRecord; existing: StoredEquipmentDocMeta }
    | { kind: 'delete'; docId: string };

  const ops: BatchOp[] = [];
  let created = 0;
  let updated = 0;
  let deleted = 0;

  for (const [docId, record] of nextById.entries()) {
    const existing = existingDocsMap.get(docId);
    if (!existing) {
      ops.push({ kind: 'set', docId, record });
      created += 1;
    } else if (!recordsEqual(existing.record, record)) {
      ops.push({ kind: 'update', docId, record, existing });
      updated += 1;
    }
  }

  for (const existingId of existingDocsMap.keys()) {
    if (!nextById.has(existingId)) {
      ops.push({ kind: 'delete', docId: existingId });
      deleted += 1;
    }
  }

  try {
    for (let i = 0; i < ops.length; i += BATCH_CHUNK_SIZE) {
      const slice = ops.slice(i, i + BATCH_CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const op of slice) {
        const ref = doc(db, EQUIPMENT_COLLECTION, op.docId);
        if (op.kind === 'set') {
          batch.set(ref, toFirestoreEquipmentPayload(op.record, uid));
        } else if (op.kind === 'update') {
          batch.update(ref, toFirestoreEquipmentPayload(op.record, uid, op.existing));
        } else {
          batch.delete(ref);
        }
      }
      await batch.commit();
    }

    const metaRef = doc(db, META_COLLECTION, META_DOC_ID);
    const metaPayload = buildMetaPayload(records, fileName, uid);
    if (metaExists) {
      await updateDoc(metaRef, metaPayload);
    } else {
      await setDoc(metaRef, metaPayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, EQUIPMENT_COLLECTION);
  }

  return { created, updated, deleted };
}

export async function saveSingleEquipmentToFirestore(
  previousRecord: EquipmentRecord,
  updatedRecord: EquipmentRecord,
  existingDocsMap: Map<string, StoredEquipmentDocMeta>,
  allRecordsAfterSave: EquipmentRecord[],
  fileName: string,
  uid: string,
  metaExists: boolean
): Promise<void> {
  const prevDocId = toEquipmentDocId(previousRecord.no, previousRecord.sl);
  const nextDocId = toEquipmentDocId(updatedRecord.no, updatedRecord.sl);
  const existing = existingDocsMap.get(prevDocId);

  try {
    if (prevDocId === nextDocId && existing) {
      await updateDoc(
        doc(db, EQUIPMENT_COLLECTION, nextDocId),
        toFirestoreEquipmentPayload(updatedRecord, uid, existing)
      );
    } else {
      if (existing) {
        await deleteDoc(doc(db, EQUIPMENT_COLLECTION, prevDocId));
      }
      const nextExisting = existingDocsMap.get(nextDocId);
      if (nextExisting) {
        await updateDoc(
          doc(db, EQUIPMENT_COLLECTION, nextDocId),
          toFirestoreEquipmentPayload(updatedRecord, uid, nextExisting)
        );
      } else {
        await setDoc(
          doc(db, EQUIPMENT_COLLECTION, nextDocId),
          toFirestoreEquipmentPayload(updatedRecord, uid)
        );
      }
    }

    const metaRef = doc(db, META_COLLECTION, META_DOC_ID);
    const metaPayload = buildMetaPayload(allRecordsAfterSave, fileName, uid);
    if (metaExists) {
      await updateDoc(metaRef, metaPayload);
    } else {
      await setDoc(metaRef, metaPayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${EQUIPMENT_COLLECTION}/${nextDocId}`);
  }
}

export async function deleteSingleEquipmentFromFirestore(
  removedRecord: EquipmentRecord,
  allRecordsAfterDelete: EquipmentRecord[],
  fileName: string,
  uid: string,
  metaExists: boolean
): Promise<void> {
  const docId = toEquipmentDocId(removedRecord.no, removedRecord.sl);
  try {
    await deleteDoc(doc(db, EQUIPMENT_COLLECTION, docId));
    const metaRef = doc(db, META_COLLECTION, META_DOC_ID);
    const metaPayload = buildMetaPayload(allRecordsAfterDelete, fileName, uid);
    if (metaExists) {
      await updateDoc(metaRef, metaPayload);
    } else {
      await setDoc(metaRef, metaPayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${EQUIPMENT_COLLECTION}/${docId}`);
  }
}
