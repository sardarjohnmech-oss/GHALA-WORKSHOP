/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnalyticsPanels } from './components/AnalyticsPanels';
import { EquipmentModal } from './components/EquipmentModal';
import { EquipmentTable } from './components/EquipmentTable';
import {
  FilterToolbar,
  type ImportNotice,
  type ImportedSheetMeta,
} from './components/FilterToolbar';
import { HeaderHero } from './components/HeaderHero';
import { KpiTiles } from './components/KpiTiles';
import { SearchBar } from './components/SearchBar';
import { EQUIPMENT_DATA } from './data/equipmentData';
import type { EquipmentRecord, ExpiryWindow, FilterState } from './types/equipment';
import {
  downloadEquipmentCsv,
  evaluateBaseList,
  sortEvaluatedList,
} from './utils/certificateUtils';
import { parseEquipmentExcelFile } from './utils/excelImport';
import { decodeQrUrlFromDataUri, lookupBundledLink } from './utils/qrDecoder';
import {
  clearImportedDataset,
  loadImportedDataset,
  saveImportedDataset,
} from './utils/storage';

const DEFAULT_FILTERS: FilterState = {
  q: '',
  status: '',
  cert: '',
  loc: '',
  sort: 'sl',
};

export default function App() {
  const [records, setRecords] = useState<EquipmentRecord[]>(EQUIPMENT_DATA);
  const [importedMeta, setImportedMeta] = useState<ImportedSheetMeta | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [importNotice, setImportNotice] = useState<ImportNotice | null>(null);

  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [windowDays, setWindowDays] = useState<ExpiryWindow>(30);
  const [selectedItem, setSelectedItem] = useState<EquipmentRecord | null>(null);

  useEffect(() => {
    let active = true;
    loadImportedDataset()
      .then(async (saved) => {
        if (!active || !saved || !saved.records.length) return;
        setRecords(saved.records);
        setImportedMeta({
          fileName: saved.fileName,
          importedAt: saved.importedAt,
          qrCount: saved.qrCount,
        });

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
            setRecords(updated);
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

  const uniqueLocations = useMemo(
    () =>
      Array.from(new Set(records.map((d) => d.loc))).sort((a, b) =>
        a.localeCompare(b)
      ),
    [records]
  );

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

  const filteredAndSortedList = useMemo(() => {
    const statusFiltered = filters.status
      ? baseList.filter((entry) => entry.status === filters.status)
      : baseList;
    return sortEvaluatedList(statusFiltered, filters.sort);
  }, [baseList, filters.status, filters.sort]);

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
    downloadEquipmentCsv(filteredAndSortedList);
  }, [filteredAndSortedList]);

  const handleImportFile = useCallback(async (file: File) => {
    setIsImporting(true);
    setImportNotice(null);
    try {
      const result = await parseEquipmentExcelFile(file);
      const meta: ImportedSheetMeta = {
        fileName: file.name,
        importedAt: new Date().toISOString(),
        qrCount: result.qrCount,
      };
      await saveImportedDataset({
        records: result.records,
        ...meta,
      });
      setRecords(result.records);
      setImportedMeta(meta);
      setFilters(DEFAULT_FILTERS);
      setSelectedItem(null);
      setImportNotice({
        type: 'success',
        message: `Imported and saved ${result.records.length} equipment rows (${result.qrCount} original QR images) from "${file.name}".`,
      });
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
  }, []);

  const handleLinkResolved = useCallback(
    (targetItem: EquipmentRecord, resolvedLink: string) => {
      if (!resolvedLink) return;
      setRecords((prev) => {
        let changed = false;
        const next = prev.map((r) => {
          if (r === targetItem || (r.sl === targetItem.sl && r.no === targetItem.no && !r.link)) {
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

  const handleRestoreDefault = useCallback(async () => {
    await clearImportedDataset().catch(() => undefined);
    setRecords(EQUIPMENT_DATA);
    setImportedMeta(null);
    setFilters(DEFAULT_FILTERS);
    setSelectedItem(null);
    setImportNotice({
      type: 'success',
      message: 'Restored default workshop equipment sheet.',
    });
  }, []);

  return (
    <>
      <div className="no-print-root">
        <HeaderHero />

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
            shownCount={filteredAndSortedList.length}
            totalCount={records.length}
            importedMeta={importedMeta}
            isImporting={isImporting}
            importNotice={importNotice}
            onFilterChange={handleFilterChange}
            onWindowChange={setWindowDays}
            onReset={handleReset}
            onDownloadCsv={handleDownloadCsv}
            onImportFile={handleImportFile}
            onRestoreDefault={handleRestoreDefault}
            onDismissNotice={() => setImportNotice(null)}
          />

          <EquipmentTable
            rows={filteredAndSortedList}
            onSelect={(entry) => setSelectedItem(entry.item)}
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
    </>
  );
}
