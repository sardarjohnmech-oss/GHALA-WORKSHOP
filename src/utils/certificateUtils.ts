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

export function evaluateCerts(
  item: EquipmentRecord,
  windowDays: ExpiryWindow,
  onlyCert?: '' | CertKey,
  today: Date = getTodayMidnight()
): CertEvaluation[] {
  return CERT_KEYS.filter(([k]) => Boolean(item[k]) && (!onlyCert || onlyCert === k)).map(([k, label]) => {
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
      return true;
    })
    .map(({ item, index, searchKey }) => {
      const certs = evaluateCerts(item, windowDays, filters.cert, today);
      const allCerts = filters.cert ? evaluateCerts(item, windowDays, '', today) : certs;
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

export function sortEvaluatedList(
  list: EvaluatedEquipment[],
  sort: FilterState['sort']
): EvaluatedEquipment[] {
  const copy = [...list];
  if (sort === 'exp') {
    copy.sort((a, b) => a.minDays - b.minDays || a.index - b.index);
  } else if (sort === 'loc') {
    copy.sort((a, b) => a.item.loc.localeCompare(b.item.loc) || a.index - b.index);
  } else {
    copy.sort((a, b) => a.index - b.index);
  }
  return copy;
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

