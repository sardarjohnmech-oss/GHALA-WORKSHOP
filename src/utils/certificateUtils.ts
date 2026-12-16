import type {
  CertEvaluation,
  CertKey,
  CertStatus,
  EquipmentRecord,
  EvaluatedEquipment,
  ExpiryWindow,
  FilterState,
} from '../types/equipment';

export const CERT_KEYS: ReadonlyArray<readonly [CertKey, string]> = [
  ['tpi', 'TPI'],
  ['mpi', 'MPI'],
  ['c1', 'CALI 1'],
  ['c2', 'CALI 2'],
] as const;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const MONTH_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: '01', label: 'Jan (01)' },
  { value: '02', label: 'Feb (02)' },
  { value: '03', label: 'Mar (03)' },
  { value: '04', label: 'Apr (04)' },
  { value: '05', label: 'May (05)' },
  { value: '06', label: 'Jun (06)' },
  { value: '07', label: 'Jul (07)' },
  { value: '08', label: 'Aug (08)' },
  { value: '09', label: 'Sep (09)' },
  { value: '10', label: 'Oct (10)' },
  { value: '11', label: 'Nov (11)' },
  { value: '12', label: 'Dec (12)' },
];

export const STATUS_LABEL: Record<CertStatus, string> = {
  exp: 'Expired',
  soon: 'Expiring soon',
  ok: 'Valid',
  none: 'No expiry',
};

const STATUS_RANK: Record<CertStatus, number> = {
  exp: 3,
  soon: 2,
  ok: 1,
  none: 0,
};

export function normalizeText(value: string): string {
  return String(value).toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function getTodayMidnight(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export function formatDateDisplay(isoDate: string): string {
  const [y, m, dd] = isoDate.split('-');
  const monthIdx = Number(m) - 1;
  return `${dd} ${MONTHS[monthIdx] ?? m} ${y}`;
}

export function daysToDate(isoDate: string, today: Date = getTodayMidnight()): number {
  const [y, m, dd] = isoDate.split('-').map(Number);
  const target = new Date(y, m - 1, dd);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

export function formatRelativeDays(days: number): string {
  if (days < 0) {
    const abs = Math.abs(days);
    return `${abs} ${abs === 1 ? 'day ago' : 'days ago'}`;
  }
  if (days === 0) {
    return 'today';
  }
  return `in ${days} ${days === 1 ? 'day' : 'days'}`;
}

export function getDateStatus(days: number, windowDays: ExpiryWindow): Exclude<CertStatus, 'none'> {
  if (days < 0) return 'exp';
  if (days <= windowDays) return 'soon';
  return 'ok';
}

export function matchesYearMonth(
  isoDate: string | null | undefined,
  year?: string,
  month?: string
): boolean {
  if (!isoDate) return false;
  if (year && isoDate.slice(0, 4) !== year) return false;
  if (month && isoDate.slice(5, 7) !== month) return false;
  return true;
}

export function getUniqueYears(records: EquipmentRecord[]): string[] {
  const years = new Set<string>();
  for (const record of records) {
    for (const [k] of CERT_KEYS) {
      const date = record[k];
      if (date && /^\d{4}-/.test(date)) {
        years.add(date.slice(0, 4));
      }
    }
  }
  return Array.from(years).sort((a, b) => a.localeCompare(b));
}

export function evaluateCerts(
  item: EquipmentRecord,
  windowDays: ExpiryWindow,
  onlyCert?: '' | CertKey,
  today: Date = getTodayMidnight(),
  year?: string,
  month?: string
): CertEvaluation[] {
  return CERT_KEYS.filter(([k]) => {
    const date = item[k];
    if (!date) return false;
    if (onlyCert && onlyCert !== k) return false;
    if ((year || month) && !matchesYearMonth(date, year, month)) return false;
    return true;
  }).map(([k, label]) => {
    const date = item[k] as string;
    const days = daysToDate(date, today);
    return {
      key: k,
      label,
      date,
      days,
      status: getDateStatus(days, windowDays),
    };
  });
}

export function getOverallStatus(certs: CertEvaluation[]): CertStatus {
  let result: CertStatus = 'none';
  for (const cert of certs) {
    if (STATUS_RANK[cert.status] > STATUS_RANK[result]) {
      result = cert.status;
    }
  }
  return result;
}

export function getMinDays(certs: CertEvaluation[]): number {
  return certs.length > 0 ? Math.min(...certs.map((c) => c.days)) : 1e9;
}

export function buildSearchKey(item: EquipmentRecord): string {
  return normalizeText(`${item.sl} ${item.no} ${item.desc} ${item.loc}`);
}

export function evaluateBaseList(
  data: EquipmentRecord[],
  filters: FilterState,
  windowDays: ExpiryWindow,
  today: Date = getTodayMidnight()
): EvaluatedEquipment[] {
  const terms = filters.q
    .toLowerCase()
    .split(/\s+/)
    .map(normalizeText)
    .filter(Boolean);

  return data
    .map((item, index) => ({
      item,
      index,
      searchKey: buildSearchKey(item),
    }))
    .filter(({ item, searchKey }) => {
      if (filters.loc && item.loc !== filters.loc) return false;
      if (terms.length > 0 && !terms.every((t) => searchKey.includes(t))) return false;
      if (filters.cert && !item[filters.cert]) return false;
      if (filters.year || filters.month) {
        const hasMatchingDate = CERT_KEYS.some(
          ([k]) =>
            (!filters.cert || filters.cert === k) &&
            matchesYearMonth(item[k], filters.year, filters.month)
        );
        if (!hasMatchingDate) return false;
      }
      return true;
    })
    .map(({ item, index, searchKey }) => {
      const certs = evaluateCerts(
        item,
        windowDays,
        filters.cert,
        today,
        filters.year,
        filters.month
      );
      const allCerts =
        filters.cert || filters.year || filters.month
          ? evaluateCerts(item, windowDays, '', today)
          : certs;
      return {
        item,
        index,
        searchKey,
        certs,
        allCerts,
        status: getOverallStatus(certs),
        minDays: getMinDays(certs),
      };
    });
}

export interface MergeEquipmentSummary {
  merged: EquipmentRecord[];
  updatedCount: number;
  addedCount: number;
}

export function mergeEquipmentRecords(
  existing: EquipmentRecord[],
  imported: EquipmentRecord[],
  presentColumns: {
    sl: boolean;
    no: boolean;
    desc: boolean;
    loc: boolean;
    tpi: boolean;
    mpi: boolean;
    c1: boolean;
    c2: boolean;
    qr: boolean;
    link: boolean;
  }
): MergeEquipmentSummary {
  const merged = existing.map((item) => ({ ...item }));
  const keyToIndex = new Map<string, number>();

  merged.forEach((item, idx) => {
    const key = normalizeText(item.no);
    if (key && !keyToIndex.has(key)) {
      keyToIndex.set(key, idx);
    }
  });

  let updatedCount = 0;
  let addedCount = 0;

  for (const imp of imported) {
    const key = normalizeText(imp.no);
    const existingIdx = key ? keyToIndex.get(key) : undefined;

    if (existingIdx !== undefined) {
      const prev = merged[existingIdx];
      merged[existingIdx] = {
        sl: presentColumns.sl && imp.sl ? imp.sl : prev.sl,
        no: presentColumns.no && imp.no ? imp.no : prev.no,
        desc:
          presentColumns.desc && imp.desc && imp.desc !== 'Equipment item'
            ? imp.desc
            : prev.desc,
        loc:
          presentColumns.loc && imp.loc && imp.loc !== 'UNASSIGNED'
            ? imp.loc
            : prev.loc,
        tpi: presentColumns.tpi ? imp.tpi : prev.tpi,
        mpi: presentColumns.mpi ? imp.mpi : prev.mpi,
        c1: presentColumns.c1 ? imp.c1 : prev.c1,
        c2: presentColumns.c2 ? imp.c2 : prev.c2,
        qr: imp.qr || prev.qr,
        link: imp.link || prev.link,
      };
      updatedCount++;
    } else {
      const newIndex = merged.length;
      merged.push({
        ...imp,
        sl: imp.sl || String(newIndex + 1),
      });
      if (key) {
        keyToIndex.set(key, newIndex);
      }
      addedCount++;
    }
  }

  return { merged, updatedCount, addedCount };
}

export function downloadEquipmentCsv(list: EvaluatedEquipment[]): void {
  const quote = (value: string | null | undefined) =>
    `"${String(value == null ? '' : value).replace(/"/g, '""')}"`;

  const headers = [
    'Sl.No',
    'Eqpt.No',
    'Description',
    'Location',
    'TPI-EXP',
    'MPI-EXP',
    'CALI(1)-EXP',
    'CALI(2)-EXP',
    'Status',
    'Documents link',
  ];

  const lines = [
    headers.map(quote).join(','),
    ...list.map(({ item, status }) =>
      [
        item.sl,
        item.no,
        item.desc,
        item.loc,
        item.tpi || '*',
        item.mpi || '*',
        item.c1 || '*',
        item.c2 || '*',
        STATUS_LABEL[status],
        item.link,
      ]
        .map(quote)
        .join(',')
    ),
  ];

  const blob = new Blob(['\ufeff' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'GHALA_WS_certificates_list.csv';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'image/bmp': 'bmp',
};

export function downloadOriginalQrImage(qrSrc: string, eqptNo: string): void {
  if (!qrSrc) return;
  const safeName = (eqptNo || 'equipment').replace(/[^A-Za-z0-9_-]+/g, '_');

  const dataMatch = qrSrc.match(/^data:([^;]+);base64,([\s\S]+)$/i);
  if (dataMatch) {
    const mime = dataMatch[1].toLowerCase();
    const ext = MIME_TO_EXT[mime] || 'png';
    const binary = atob(dataMatch[2]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: mime });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${safeName}-QR.${ext}`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    return;
  }

  const anchor = document.createElement('a');
  anchor.href = qrSrc;
  anchor.download = `${safeName}-QR.png`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

