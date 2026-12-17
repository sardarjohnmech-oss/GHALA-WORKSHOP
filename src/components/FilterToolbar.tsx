import { FileSpreadsheet, Plus, Upload } from 'lucide-react';
import { useRef } from 'react';
import type {
  CertKey,
  CertStatus,
  ExpiryWindow,
  FilterState,
} from '../types/equipment';
import { MONTH_OPTIONS } from '../utils/certificateUtils';

export interface ImportedSheetMeta {
  fileName: string;
  importedAt: string;
  qrCount: number;
}

export interface ImportNotice {
  type: 'success' | 'error';
  message: string;
}

interface FilterToolbarProps {
  filters: FilterState;
  windowDays: ExpiryWindow;
  locations: string[];
  years: string[];
  shownCount: number;
  totalCount: number;
  importedMeta: ImportedSheetMeta | null;
  isImporting: boolean;
  importNotice: ImportNotice | null;
  isAdminUnlocked: boolean;
  onFilterChange: <K extends keyof FilterState>(key: K, value: FilterState[K]) => void;
  onWindowChange: (windowDays: ExpiryWindow) => void;
  onReset: () => void;
  onDownloadCsv: () => void;
  onImportFile: (file: File) => void;
  onAddEquipment: () => void;
  onDismissNotice: () => void;
}

export function FilterToolbar({
  filters,
  windowDays,
  locations,
  years,
  shownCount,
  totalCount,
  importedMeta,
  isImporting,
  importNotice,
  isAdminUnlocked,
  onFilterChange,
  onWindowChange,
  onReset,
  onDownloadCsv,
  onImportFile,
  onAddEquipment,
  onDismissNotice,
}: FilterToolbarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      onImportFile(file);
    }
  };

  return (
    <>
      <div className="bg-white rounded-xl px-[18px] py-3.5 shadow-[0_6px_20px_rgba(10,92,22,0.125)] flex flex-wrap gap-3 items-end mb-3.5">
        <label className="flex flex-col text-[0.8rem] font-bold text-[#506357] gap-1 flex-[1_1_150px] min-w-[140px]">
          Status
          <select
            value={filters.status}
            onChange={(e) =>
              onFilterChange('status', e.target.value as '' | Exclude<CertStatus, 'none'>)
            }
            className="text-[0.95rem] font-normal px-2.5 py-[9px] border-2 border-[#cfe3d5] rounded-lg bg-white text-[#14261b] focus:border-[#108820]"
          >
            <option value="">All</option>
            <option value="exp">Expired</option>
            <option value="soon">Expiring soon</option>
            <option value="ok">Valid</option>
          </select>
        </label>

        <label className="flex flex-col text-[0.8rem] font-bold text-[#506357] gap-1 flex-[1_1_150px] min-w-[140px]">
          Certificate
          <select
            value={filters.cert}
            onChange={(e) => onFilterChange('cert', e.target.value as '' | CertKey)}
            className="text-[0.95rem] font-normal px-2.5 py-[9px] border-2 border-[#cfe3d5] rounded-lg bg-white text-[#14261b] focus:border-[#108820]"
          >
            <option value="">All certificates</option>
            <option value="tpi">TPI</option>
            <option value="mpi">MPI</option>
            <option value="c1">CALI 1</option>
            <option value="c2">CALI 2</option>
          </select>
        </label>

        <label className="flex flex-col text-[0.8rem] font-bold text-[#506357] gap-1 flex-[1_1_135px] min-w-[130px]">
          Location
          <select
            value={filters.loc}
            onChange={(e) => onFilterChange('loc', e.target.value)}
            className="text-[0.95rem] font-normal px-2.5 py-[9px] border-2 border-[#cfe3d5] rounded-lg bg-white text-[#14261b] focus:border-[#108820]"
          >
            <option value="">All locations</option>
            {locations.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col text-[0.8rem] font-bold text-[#506357] gap-1 flex-[1_1_120px] min-w-[115px]">
          Expiry Year
          <select
            value={filters.year}
            onChange={(e) => onFilterChange('year', e.target.value)}
            className="text-[0.95rem] font-normal px-2.5 py-[9px] border-2 border-[#cfe3d5] rounded-lg bg-white text-[#14261b] focus:border-[#108820]"
          >
            <option value="">All years</option>
            {years.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col text-[0.8rem] font-bold text-[#506357] gap-1 flex-[1_1_125px] min-w-[120px]">
          Expiry Month
          <select
            value={filters.month}
            onChange={(e) => onFilterChange('month', e.target.value)}
            className="text-[0.95rem] font-normal px-2.5 py-[9px] border-2 border-[#cfe3d5] rounded-lg bg-white text-[#14261b] focus:border-[#108820]"
          >
            <option value="">All months</option>
            {MONTH_OPTIONS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col text-[0.8rem] font-bold text-[#506357] gap-1 flex-[1_1_150px] min-w-[140px]">
          &ldquo;Expiring soon&rdquo; means within
          <select
            value={windowDays}
            onChange={(e) => onWindowChange(Number(e.target.value) as ExpiryWindow)}
            className="text-[0.95rem] font-normal px-2.5 py-[9px] border-2 border-[#cfe3d5] rounded-lg bg-white text-[#14261b] focus:border-[#108820]"
          >
            <option value={30}>30 days</option>
            <option value={60}>60 days</option>
            <option value={90}>90 days</option>
          </select>
        </label>

        <button
          type="button"
          onClick={onReset}
          className="font-semibold cursor-pointer bg-white text-[#108820] hover:bg-[#eef6f0] px-4 py-2.5 rounded-lg border-2 border-[#108820] transition-colors shrink-0"
        >
          Reset
        </button>
      </div>

      <div className="flex justify-between items-center flex-wrap gap-2.5 mt-1.5 mb-2.5 mx-0.5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <p aria-live="polite" className="m-0 text-[#506357] tabular-nums">
            Showing {shownCount} of {totalCount} equipment
          </p>
          {importedMeta && (
            <span className="inline-flex items-center gap-1.5 text-[0.85rem] text-[#0a5c16] font-semibold">
              <FileSpreadsheet className="w-4 h-4 shrink-0" aria-hidden="true" />
              Saved sheet: {importedMeta.fileName} ({importedMeta.qrCount} original QR images)
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isAdminUnlocked && (
            <>
              <button
                type="button"
                onClick={onAddEquipment}
                className="inline-flex items-center gap-1.5 font-semibold cursor-pointer bg-white hover:bg-[#eef6f0] text-[#108820] px-4 py-2.5 rounded-lg border-2 border-[#108820] transition-colors shrink-0"
              >
                <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                Add equipment
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xlsm,.xls,.csv"
                onChange={handleFileChange}
                className="hidden"
                aria-label="Import Excel certificate table"
              />

              <button
                type="button"
                disabled={isImporting}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 font-semibold cursor-pointer bg-white hover:bg-[#eef6f0] disabled:opacity-60 disabled:cursor-wait text-[#108820] px-4 py-2.5 rounded-lg border-2 border-[#108820] transition-colors shrink-0"
              >
                <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                {isImporting ? 'Importing…' : 'Import Excel'}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onDownloadCsv}
            className="font-semibold cursor-pointer bg-[#108820] hover:bg-[#0a5c16] text-white px-4 py-2.5 rounded-lg border-2 border-[#108820] hover:border-[#0a5c16] transition-colors shrink-0"
          >
            Download list (CSV)
          </button>
        </div>
      </div>

      {importNotice && (
        <div
          role="status"
          className={`mb-3 rounded-lg px-4 py-2.5 text-[0.9rem] font-medium flex items-center justify-between gap-3 border ${
            importNotice.type === 'success'
              ? 'bg-[#e1f4e5] border-[#108820]/40 text-[#0a5c16]'
              : 'bg-[#fde6e6] border-[#c62828]/40 text-[#c62828]'
          }`}
        >
          <span>{importNotice.message}</span>
          <button
            type="button"
            onClick={onDismissNotice}
            aria-label="Dismiss notification"
            className="cursor-pointer bg-transparent border-0 text-current text-lg leading-none px-1"
          >
            &times;
          </button>
        </div>
      )}
    </>
  );
}
