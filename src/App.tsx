/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnalyticsPanels } from './components/AnalyticsPanels';
import { AuthGate } from './components/AuthGate';
import { DeleteConfirmModal } from './components/DeleteConfirmModal';
import { EquipmentEditModal } from './components/EquipmentEditModal';
import { EquipmentModal } from './components/EquipmentModal';
import { EquipmentTable } from './components/EquipmentTable';
import {
  FilterToolbar,
  type ImportNotice,
  type ImportedSheetMeta,
} from './components/FilterToolbar';
import { HeaderHero } from './components/HeaderHero';
import { KpiTiles } from './components/KpiTiles';
import { OfflineIndicator } from './components/PWAInstallButton';
import { SearchBar } from './components/SearchBar';
import { SecurityKeyModal } from './components/SecurityKeyModal';
import { EQUIPMENT_DATA } from './data/equipmentData';
import { auth, googleProvider } from './firebase';
import {
  checkUserIsAdmin,
  deleteSingleEquipmentFromFirestore,
  saveSingleEquipmentToFirestore,
  subscribeToLiveEquipment,
  syncEquipmentDatasetToFirestore,
  type StoredEquipmentDocMeta,
} from './services/firestoreSync';
import type { EquipmentRecord, ExpiryWindow, FilterState } from './types/equipment';
import {
  downloadEquipmentCsv,
  evaluateBaseList,
  getUniqueYears,
  mergeEquipmentRecords,
} from './utils/certificateUtils';
import { parseEquipmentExcelFile } from './utils/excelImport';
import { decodeQrUrlFromDataUri, lookupBundledLink } from './utils/qrDecoder';
import { clearLegacySecurityKey } from './utils/securityKey';
import { loadImportedDataset, saveImportedDataset } from './utils/storage';

function formatAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  switch (code) {
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a minute and try again.';
    case 'auth/popup-closed-by-user':
      return 'Google verification pop-up was closed before finishing.';
    case 'auth/popup-blocked':
      return 'Pop-up was blocked by your browser. Allow pop-ups or open the app directly in Chrome.';
    case 'auth/unauthorized-domain':
      return 'This website domain must be added to Firebase Authentication → Settings → Authorized domains.';
    default:
      return error instanceof Error ? error.message : 'Google verification failed. Please try again.';
  }
}

const DEFAULT_FILTERS: FilterState = {
  q: '',
  status: '',
  cert: '',
  loc: '',
  year: '',
  month: '',
};

export default function App() {
  const [records, setRecords] = useState<EquipmentRecord[]>(EQUIPMENT_DATA);
  const [importedMeta, setImportedMeta] = useState<ImportedSheetMeta | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [importNotice, setImportNotice] = useState<ImportNotice | null>(null);

  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [windowDays, setWindowDays] = useState<ExpiryWindow>(30);
  const [selectedItem, setSelectedItem] = useState<EquipmentRecord | null>(null);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [isAddingRecord, setIsAddingRecord] = useState(false);
  const [deletingIndex, setDeletingIndex] = useState<number | null>(null);
  const [isAdminUnlocked, setIsAdminUnlocked] = useState(false);
  const [isSecurityModalOpen, setIsSecurityModalOpen] = useState(false);

  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [isEmailVerified, setIsEmailVerified] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authGateError, setAuthGateError] = useState('');

  const [isCloudAdmin, setIsCloudAdmin] = useState(false);
  const [cloudRecordCount, setCloudRecordCount] = useState(0);
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);
  const [cloudAuthError, setCloudAuthError] = useState('');

  const cloudDocsMapRef = useRef<Map<string, StoredEquipmentDocMeta>>(new Map());
  const cloudMetaExistsRef = useRef(false);
  const activeFileNameRef = useRef('Workshop Certificates Table');

  useEffect(() => {
    clearLegacySecurityKey();
  }, []);

  useEffect(() => {
    if (importedMeta?.fileName) {
      activeFileNameRef.current = importedMeta.fileName;
    }
  }, [importedMeta?.fileName]);

  const handleLockAdmin = useCallback(() => {
    setIsAdminUnlocked(false);
    setEditingIndex(null);
    setIsAddingRecord(false);
    setDeletingIndex(null);
  }, []);

  const persistRecords = useCallback(
    async (nextRecords: EquipmentRecord[], fileNameOverride?: string) => {
      const meta: ImportedSheetMeta = {
        fileName:
          fileNameOverride || importedMeta?.fileName || 'Workshop Certificates Table',
        importedAt: new Date().toISOString(),
        qrCount: nextRecords.filter((r) => Boolean(r.qr)).length,
      };
      activeFileNameRef.current = meta.fileName;
      setImportedMeta(meta);
      await saveImportedDataset({
        records: nextRecords,
        ...meta,
      });
      return meta;
    },
    [importedMeta?.fileName]
  );

  useEffect(() => {
    let active = true;
    loadImportedDataset()
      .then(async (saved) => {
        if (!active || !saved || !saved.records.length) return;
        if (cloudDocsMapRef.current.size === 0) {
          setRecords(saved.records);
          activeFileNameRef.current = saved.fileName;
          setImportedMeta({
            fileName: saved.fileName,
            importedAt: saved.importedAt,
            qrCount: saved.qrCount,
          });
        }

        // Backfill document URLs from QR codes for previously saved sheets
        if (saved.records.some((r) => !r.link && (r.qr || r.no))) {
          let changed = false;
          const updated = await Promise.all(
            saved.records.map(async (r) => {
              if (r.link) return r;
              const decoded =
                (r.qr ? await decodeQrUrlFromDataUri(r.qr) : '') ||
                lookupBundledLink(r.no);
              if (decoded) {
                changed = true;
                return { ...r, link: decoded };
              }
              return r;
            })
          );
          if (active && changed) {
            if (cloudDocsMapRef.current.size === 0) {
              setRecords(updated);
            }
            saveImportedDataset({ ...saved, records: updated }).catch(() => undefined);
          }
        }
      })
      .catch(() => {
        // Ignore storage read failures and keep bundled records
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!active) return;
      setAuthUser(user);
      setIsEmailVerified(Boolean(user?.emailVerified));
      setCloudAuthError('');
      try {
        if (user && user.emailVerified) {
          const admin = await checkUserIsAdmin(user);
          if (active) {
            setIsCloudAdmin(admin);
          }
        } else if (active) {
          setIsCloudAdmin(false);
        }
      } catch (error) {
        if (active) {
          setIsCloudAdmin(false);
          setCloudAuthError(
            error instanceof Error ? error.message : 'Unable to verify admin privileges.'
          );
        }
      } finally {
        if (active) {
          setAuthReady(true);
        }
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!authReady || !authUser || !isEmailVerified) return;
    let active = true;

    const unsubscribe = subscribeToLiveEquipment(
      async (cloudRecords, docsMap) => {
        if (!active) return;
        cloudDocsMapRef.current = docsMap;
        setCloudRecordCount(cloudRecords.length);

        if (cloudRecords.length > 0) {
          setRecords(cloudRecords);
          const mirrorMeta: ImportedSheetMeta = {
            fileName: activeFileNameRef.current || 'Live Cloud Table',
            importedAt: new Date().toISOString(),
            qrCount: cloudRecords.filter((r) => Boolean(r.qr)).length,
          };
          saveImportedDataset({
            records: cloudRecords,
            ...mirrorMeta,
          }).catch(() => undefined);

          if (cloudRecords.some((r) => !r.link && (r.qr || r.no))) {
            let changed = false;
            const resolved = await Promise.all(
              cloudRecords.map(async (r) => {
                if (r.link) return r;
                const decoded =
                  (r.qr ? await decodeQrUrlFromDataUri(r.qr) : '') ||
                  lookupBundledLink(r.no);
                if (decoded) {
                  changed = true;
                  return { ...r, link: decoded };
                }
                return r;
              })
            );
            if (active && changed) {
              setRecords(resolved);
              saveImportedDataset({
                records: resolved,
                ...mirrorMeta,
              }).catch(() => undefined);
            }
          }
        }
      },
      (meta) => {
        if (!active) return;
        cloudMetaExistsRef.current = Boolean(meta);
        if (meta) {
          activeFileNameRef.current = meta.fileName;
          setImportedMeta(meta);
        }
      }
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, [authReady, authUser, isEmailVerified]);

  const uniqueLocations = useMemo(
    () =>
      Array.from(new Set(records.map((d) => d.loc))).sort((a, b) =>
        a.localeCompare(b)
      ),
    [records]
  );

  const uniqueYears = useMemo(() => getUniqueYears(records), [records]);

  const baseList = useMemo(
    () => evaluateBaseList(records, filters, windowDays),
    [records, filters, windowDays]
  );

  const counts = useMemo(() => {
    const summary = { exp: 0, soon: 0, ok: 0 };
    for (const entry of baseList) {
      if (entry.status !== 'none') {
        summary[entry.status] += 1;
      }
    }
    return summary;
  }, [baseList]);

  const filteredList = useMemo(() => {
    return filters.status
      ? baseList.filter((entry) => entry.status === filters.status)
      : baseList;
  }, [baseList, filters.status]);

  const handleFilterChange = useCallback(
    <K extends keyof FilterState>(key: K, value: FilterState[K]) => {
      setFilters((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  const handleReset = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
    setWindowDays(30);
  }, []);

  const handleDownloadCsv = useCallback(() => {
    downloadEquipmentCsv(filteredList);
  }, [filteredList]);

  const handleGateGoogleSignIn = useCallback(async () => {
    setAuthGateError('');
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      setAuthGateError(formatAuthError(error));
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const handleSignInGoogle = useCallback(async () => {
    setCloudAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      setCloudAuthError(formatAuthError(error));
    }
  }, []);

  const handleSignOutGoogle = useCallback(async () => {
    setCloudAuthError('');
    setAuthGateError('');
    try {
      await signOut(auth);
      setIsAdminUnlocked(false);
      setIsCloudAdmin(false);
      setIsEmailVerified(false);
      setSelectedItem(null);
      setEditingIndex(null);
      setDeletingIndex(null);
      cloudDocsMapRef.current = new Map();
      setCloudRecordCount(0);
    } catch (error) {
      setCloudAuthError(
        error instanceof Error ? error.message : 'Unable to sign out right now.'
      );
    }
  }, []);

  const handleSyncToCloud = useCallback(async () => {
    if (!isAdminUnlocked || !isCloudAdmin || !authUser) return;
    setIsSyncingCloud(true);
    setCloudAuthError('');
    try {
      const summary = await syncEquipmentDatasetToFirestore(
        records,
        cloudDocsMapRef.current,
        activeFileNameRef.current || 'Ghala Workshop Certificates',
        authUser.uid,
        cloudMetaExistsRef.current
      );
      setImportNotice({
        type: 'success',
        message: `Live cloud synced (${summary.created} added, ${summary.updated} updated, ${summary.deleted} removed).`,
      });
    } catch (error) {
      setCloudAuthError(
        error instanceof Error ? error.message : 'Unable to sync records to Firestore.'
      );
    } finally {
      setIsSyncingCloud(false);
    }
  }, [isAdminUnlocked, isCloudAdmin, authUser, records]);

  const handleImportFile = useCallback(
    async (file: File) => {
      if (!isAdminUnlocked) return;
      setIsImporting(true);
      setImportNotice(null);
      try {
        const result = await parseEquipmentExcelFile(file);
        const { merged, updatedCount, addedCount } = mergeEquipmentRecords(
          records,
          result.records,
          result.presentColumns
        );
        await persistRecords(merged, file.name);
        setRecords(merged);
        setSelectedItem(null);
        setEditingIndex(null);
        setDeletingIndex(null);

        if (isCloudAdmin && authUser) {
          setIsSyncingCloud(true);
          try {
            const summary = await syncEquipmentDatasetToFirestore(
              merged,
              cloudDocsMapRef.current,
              file.name,
              authUser.uid,
              cloudMetaExistsRef.current
            );
            setImportNotice({
              type: 'success',
              message: `Synced "${file.name}" live to cloud: updated ${updatedCount}, added ${addedCount} (${merged.length} total; ${summary.created} new / ${summary.updated} changed in Firestore).`,
            });
          } finally {
            setIsSyncingCloud(false);
          }
        } else {
          setImportNotice({
            type: 'success',
            message: `Saved "${file.name}" locally: updated ${updatedCount} and added ${addedCount} items (${merged.length} total). Sign in with Google Admin under Security Key to publish live to all devices.`,
          });
        }
      } catch (error) {
        setImportNotice({
          type: 'error',
          message:
            error instanceof Error
              ? error.message
              : 'Unable to import the selected Excel file.',
        });
      } finally {
        setIsImporting(false);
      }
    },
    [isAdminUnlocked, isCloudAdmin, authUser, records, persistRecords]
  );

  const handleLinkResolved = useCallback(
    (targetItem: EquipmentRecord, resolvedLink: string) => {
      if (!resolvedLink) return;
      setRecords((prev) => {
        let changed = false;
        const next = prev.map((r) => {
          if (
            r === targetItem ||
            (r.sl === targetItem.sl && r.no === targetItem.no && !r.link)
          ) {
            changed = true;
            return { ...r, link: resolvedLink };
          }
          return r;
        });
        if (changed && importedMeta) {
          saveImportedDataset({
            records: next,
            ...importedMeta,
          }).catch(() => undefined);
        }
        return changed ? next : prev;
      });
    },
    [importedMeta]
  );

  const createDraftRecord = useMemo<EquipmentRecord>(() => {
    let maxSl = 0;
    for (const r of records) {
      const parsed = Number.parseInt(r.sl, 10);
      if (!Number.isNaN(parsed) && parsed > maxSl) {
        maxSl = parsed;
      }
    }
    return {
      sl: String(maxSl + 1),
      no: '',
      desc: '',
      loc: '',
      tpi: null,
      mpi: null,
      c1: null,
      c2: null,
      qr: '',
      link: '',
    };
  }, [records]);

  const handleSaveRecord = useCallback(
    async (savedRecord: EquipmentRecord) => {
      if (!isAdminUnlocked) return;

      if (isAddingRecord) {
        const next = [...records, savedRecord];
        setRecords(next);
        setIsAddingRecord(false);
        await persistRecords(next).catch(() => undefined);

        if (isCloudAdmin && authUser) {
          try {
            await saveSingleEquipmentToFirestore(
              savedRecord,
              savedRecord,
              cloudDocsMapRef.current,
              next,
              activeFileNameRef.current,
              authUser.uid,
              cloudMetaExistsRef.current
            );
            setImportNotice({
              type: 'success',
              message: `Added "${savedRecord.no}" live across all devices.`,
            });
          } catch (error) {
            setImportNotice({
              type: 'error',
              message:
                error instanceof Error
                  ? error.message
                  : `Saved "${savedRecord.no}" locally, but cloud sync failed.`,
            });
          }
        } else {
          setImportNotice({
            type: 'success',
            message: `Added "${savedRecord.no}" locally. Sign in with Google Admin under Security Key to publish live.`,
          });
        }
        return;
      }

      if (editingIndex === null) return;
      const previous = records[editingIndex];
      const next = records.map((r, idx) => (idx === editingIndex ? savedRecord : r));
      setRecords(next);
      setEditingIndex(null);
      if (selectedItem && previous === selectedItem) {
        setSelectedItem(savedRecord);
      }
      await persistRecords(next).catch(() => undefined);

      if (isCloudAdmin && authUser && previous) {
        try {
          await saveSingleEquipmentToFirestore(
            previous,
            savedRecord,
            cloudDocsMapRef.current,
            next,
            activeFileNameRef.current,
            authUser.uid,
            cloudMetaExistsRef.current
          );
          setImportNotice({
            type: 'success',
            message: `Updated "${savedRecord.no}" live across all devices.`,
          });
        } catch (error) {
          setImportNotice({
            type: 'error',
            message:
              error instanceof Error
                ? error.message
                : `Saved "${savedRecord.no}" locally, but cloud sync failed.`,
          });
        }
      } else {
        setImportNotice({
          type: 'success',
          message: `Updated "${savedRecord.no}" locally. Sign in with Google Admin under Security Key to publish live.`,
        });
      }
    },
    [
      isAdminUnlocked,
      isAddingRecord,
      isCloudAdmin,
      authUser,
      editingIndex,
      records,
      selectedItem,
      persistRecords,
    ]
  );

  const handleConfirmDelete = useCallback(async () => {
    if (!isAdminUnlocked || deletingIndex === null) return;
    const removed = records[deletingIndex];
    const next = records.filter((_, idx) => idx !== deletingIndex);
    setRecords(next);
    setDeletingIndex(null);
    if (selectedItem && removed === selectedItem) {
      setSelectedItem(null);
    }
    await persistRecords(next).catch(() => undefined);
    if (removed) {
      if (isCloudAdmin && authUser) {
        try {
          await deleteSingleEquipmentFromFirestore(
            removed,
            next,
            activeFileNameRef.current,
            authUser.uid,
            cloudMetaExistsRef.current
          );
          setImportNotice({
            type: 'success',
            message: `Deleted "${removed.no}" live from cloud.`,
          });
        } catch (error) {
          setImportNotice({
            type: 'error',
            message:
              error instanceof Error
                ? error.message
                : `Deleted "${removed.no}" locally, but cloud delete failed.`,
          });
        }
      } else {
        setImportNotice({
          type: 'success',
          message: `Deleted "${removed.no}" locally. Sign in with Google Admin under Security Key to publish live.`,
        });
      }
    }
  }, [isAdminUnlocked, isCloudAdmin, authUser, deletingIndex, records, selectedItem, persistRecords]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#eef6f0] flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl shadow-[0_10px_30px_rgba(10,92,22,0.12)] border border-[#cfe3d5] px-6 py-5 text-center space-y-2">
          <p className="m-0 text-base font-bold text-[#0a5c16]">
            GHALA PLANT WORKSHOP CERTIFICATES
          </p>
          <p className="m-0 text-sm text-[#506357]">Checking verified workshop session…</p>
        </div>
      </div>
    );
  }

  if (!authUser || !isEmailVerified) {
    return (
      <>
        <AuthGate
          authError={authGateError}
          isBusy={authBusy}
          onGoogleSignIn={handleGateGoogleSignIn}
        />
        <OfflineIndicator />
      </>
    );
  }

  return (
    <>
      <div className="no-print-root">
        <HeaderHero
          isAdminUnlocked={isAdminUnlocked}
          onOpenSecurityModal={() => setIsSecurityModalOpen(true)}
          onLockAdmin={handleLockAdmin}
        />

        <main className="w-full -mt-[44px] px-5 sm:px-8 pb-12">
          <SearchBar
            value={filters.q}
            onChange={(q) => handleFilterChange('q', q)}
          />

          <KpiTiles
            total={baseList.length}
            validCount={counts.ok}
            soonCount={counts.soon}
            expiredCount={counts.exp}
            windowDays={windowDays}
            activeStatus={filters.status}
            onToggleStatus={(status) => handleFilterChange('status', status)}
          />

          <AnalyticsPanels
            baseList={baseList}
            activeCert={filters.cert}
            activeLoc={filters.loc}
            onSelectCert={(cert) => handleFilterChange('cert', cert)}
            onSelectLoc={(loc) => handleFilterChange('loc', loc)}
          />

          <FilterToolbar
            filters={filters}
            windowDays={windowDays}
            locations={uniqueLocations}
            years={uniqueYears}
            shownCount={filteredList.length}
            totalCount={records.length}
            importedMeta={importedMeta}
            isImporting={isImporting}
            importNotice={importNotice}
            isAdminUnlocked={isAdminUnlocked}
            onFilterChange={handleFilterChange}
            onWindowChange={setWindowDays}
            onReset={handleReset}
            onDownloadCsv={handleDownloadCsv}
            onImportFile={handleImportFile}
            onAddEquipment={() => {
              if (!isAdminUnlocked) return;
              setEditingIndex(null);
              setIsAddingRecord(true);
            }}
            onDismissNotice={() => setImportNotice(null)}
          />

          <EquipmentTable
            rows={filteredList}
            isAdminUnlocked={isAdminUnlocked}
            onSelect={(entry) => setSelectedItem(entry.item)}
            onEdit={(entry) => {
              if (isAdminUnlocked) {
                setIsAddingRecord(false);
                setEditingIndex(entry.index);
              }
            }}
            onDelete={(entry) => {
              if (isAdminUnlocked) setDeletingIndex(entry.index);
            }}
            onResetFilters={handleReset}
          />
        </main>
      </div>

      <EquipmentModal
        item={selectedItem}
        windowDays={windowDays}
        onClose={() => setSelectedItem(null)}
        onLinkResolved={handleLinkResolved}
      />

      <EquipmentEditModal
        item={
          isAdminUnlocked
            ? isAddingRecord
              ? createDraftRecord
              : editingIndex !== null
                ? records[editingIndex] ?? null
                : null
            : null
        }
        mode={isAddingRecord ? 'create' : 'edit'}
        existingLocations={uniqueLocations}
        existingEqptNos={records.map((r) => r.no)}
        onSave={handleSaveRecord}
        onClose={() => {
          setIsAddingRecord(false);
          setEditingIndex(null);
        }}
      />

      <DeleteConfirmModal
        item={isAdminUnlocked && deletingIndex !== null ? records[deletingIndex] ?? null : null}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeletingIndex(null)}
      />

      <SecurityKeyModal
        open={isSecurityModalOpen}
        isUnlocked={isAdminUnlocked}
        authUserEmail={authUser?.email ?? null}
        isCloudAdmin={isCloudAdmin}
        cloudRecordCount={cloudRecordCount}
        isSyncingCloud={isSyncingCloud}
        cloudError={cloudAuthError}
        onUnlock={() => setIsAdminUnlocked(true)}
        onLock={handleLockAdmin}
        onClose={() => setIsSecurityModalOpen(false)}
        onSignInGoogle={handleSignInGoogle}
        onSignOutGoogle={handleSignOutGoogle}
        onSyncToCloud={handleSyncToCloud}
      />

      <OfflineIndicator />
    </>
  );
}
