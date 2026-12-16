import JSZip from 'jszip';
import * as XLSX from 'xlsx';
import type { EquipmentRecord } from '../types/equipment';
import { decodeQrUrlFromDataUri, lookupBundledLink } from './qrDecoder';

export interface PresentColumns {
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

export interface ExcelImportResult {
  records: EquipmentRecord[];
  sheetName: string;
  qrCount: number;
  skippedRows: number;
  presentColumns: PresentColumns;
}

const MONTH_MAP: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

function normalizeHeader(value: unknown): string {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toIsoDate(year: number, month: number, day: number): string | null {
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    return null;
  }
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const fullYear = year < 100 ? (year <= 79 ? 2000 + year : 1900 + year) : year;
  const dt = new Date(fullYear, month - 1, day);
  if (
    dt.getFullYear() !== fullYear ||
    dt.getMonth() !== month - 1 ||
    dt.getDate() !== day
  ) {
    return null;
  }
  return `${fullYear}-${pad2(month)}-${pad2(day)}`;
}

export function parseExcelDate(value: unknown): string | null {
  if (value == null) return null;

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return toIsoDate(value.getFullYear(), value.getMonth() + 1, value.getDate());
  }

  if (typeof value === 'number' && Number.isFinite(value) && value > 1000) {
    const parsed = XLSX.SSF.parse_date_code(value);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return toIsoDate(parsed.y, parsed.m, parsed.d);
    }
  }

  const raw = String(value).trim();
  if (
    !raw ||
    raw === '*' ||
    raw === '-' ||
    raw === '–' ||
    raw === '—' ||
    /^n\/?a$/i.test(raw) ||
    raw.toLowerCase() === 'null'
  ) {
    return null;
  }

  // ISO YYYY-MM-DD
  const isoMatch = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    return toIsoDate(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));
  }

  // DD-MMM-YY or DD MMM YYYY (e.g. 2-Oct-27, 18-Jul-27, 02 Oct 2027)
  const textMonthMatch = raw.match(/^(\d{1,2})[\s/-]+([A-Za-z]+)[\s/-]+(\d{2,4})$/);
  if (textMonthMatch) {
    const month = MONTH_MAP[textMonthMatch[2].toLowerCase()];
    if (month) {
      return toIsoDate(
        Number(textMonthMatch[3]),
        month,
        Number(textMonthMatch[1])
      );
    }
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = raw.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/);
  if (dmyMatch) {
    const first = Number(dmyMatch[1]);
    const second = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    // Prefer DD/MM/YYYY unless second > 12 (MM/DD/YYYY)
    if (second <= 12) {
      return toIsoDate(year, second, first);
    }
    return toIsoDate(year, first, second);
  }

  // Numeric string Excel serial
  if (/^\d{4,6}(\.\d+)?$/.test(raw)) {
    const parsed = XLSX.SSF.parse_date_code(Number(raw));
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return toIsoDate(parsed.y, parsed.m, parsed.d);
    }
  }

  const fallback = new Date(raw);
  if (!Number.isNaN(fallback.getTime())) {
    return toIsoDate(
      fallback.getFullYear(),
      fallback.getMonth() + 1,
      fallback.getDate()
    );
  }

  return null;
}

function getMimeTypeFromPath(filePath: string, bytes: Uint8Array): string {
  // Sniff magic bytes first so MIME type is always accurate to the original file
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return 'image/png';
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (bytes.length >= 4 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) {
    return 'image/gif';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  if (bytes.length >= 2 && bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return 'image/bmp';
  }

  const ext = filePath.split('.').pop()?.toLowerCase();
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'gif') return 'image/gif';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'svg') return 'image/svg+xml';
  if (ext === 'bmp') return 'image/bmp';
  return 'image/png';
}

function uint8ToDataUri(bytes: Uint8Array, pathHint: string): string {
  const mime = getMimeTypeFromPath(pathHint, bytes);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return `data:${mime};base64,${btoa(binary)}`;
}

function resolveZipPath(baseDir: string, target: string): string {
  if (target.startsWith('/')) return target.slice(1);
  const parts = baseDir ? baseDir.split('/').filter(Boolean) : [];
  for (const seg of target.split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') {
      parts.pop();
    } else {
      parts.push(seg);
    }
  }
  return parts.join('/');
}

function dirOf(path: string): string {
  const idx = path.lastIndexOf('/');
  return idx === -1 ? '' : path.slice(0, idx);
}

function relsPathFor(xmlPath: string): string {
  const dir = dirOf(xmlPath);
  const file = xmlPath.slice(dir ? dir.length + 1 : 0);
  return `${dir ? `${dir}/` : ''}_rels/${file}.rels`;
}

function parseXml(xmlText: string): Document {
  return new DOMParser().parseFromString(xmlText, 'application/xml');
}

function getElementsByLocalName(root: Document | Element, localName: string): Element[] {
  const result: Element[] = [];
  const all = root.getElementsByTagName('*');
  for (let i = 0; i < all.length; i++) {
    const el = all[i];
    if (el.localName === localName) {
      result.push(el);
    }
  }
  return result;
}

function firstChildLocal(parent: Element, localName: string): Element | null {
  for (let i = 0; i < parent.children.length; i++) {
    const child = parent.children[i];
    if (child.localName === localName) return child;
  }
  return null;
}

async function readRelsMap(zip: JSZip, xmlPath: string): Promise<Record<string, { target: string; type: string }>> {
  const relFile = zip.file(relsPathFor(xmlPath));
  if (!relFile) return {};
  const doc = parseXml(await relFile.async('string'));
  const rels: Record<string, { target: string; type: string }> = {};
  const baseDir = dirOf(xmlPath);
  for (const el of getElementsByLocalName(doc, 'Relationship')) {
    const id = el.getAttribute('Id');
    const target = el.getAttribute('Target');
    const type = el.getAttribute('Type') || '';
    const targetMode = el.getAttribute('TargetMode') || '';
    if (id && target) {
      const isExternal = targetMode === 'External' || /^https?:\/\//i.test(target);
      rels[id] = {
        target: isExternal ? target : resolveZipPath(baseDir, target),
        type,
      };
    }
  }
  return rels;
}

function getAttrEmbedId(el: Element): string | null {
  return (
    el.getAttribute('r:embed') ||
    el.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'embed') ||
    el.getAttribute('r:id') ||
    el.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') ||
    el.getAttribute('embed')
  );
}

interface CellCoordinate {
  row: number;
  col: number;
}

function parseCellRef(ref: string): CellCoordinate | null {
  const match = ref.match(/^([A-Z]+)(\d+)$/i);
  if (!match) return null;
  const letters = match[1].toUpperCase();
  let col = 0;
  for (let i = 0; i < letters.length; i++) {
    col = col * 26 + (letters.charCodeAt(i) - 64);
  }
  return { row: Number(match[2]) - 1, col: col - 1 };
}

function getAnchorRowCol(anchor: Element): { row: number; col: number } | null {
  const fromEl = firstChildLocal(anchor, 'from');
  if (!fromEl) return null;
  const fromRowEl = firstChildLocal(fromEl, 'row');
  const fromColEl = firstChildLocal(fromEl, 'col');
  if (!fromRowEl || !fromColEl) return null;

  const fromRow = Number(fromRowEl.textContent?.trim());
  const fromCol = Number(fromColEl.textContent?.trim());
  const fromRowOff = Number(firstChildLocal(fromEl, 'rowOff')?.textContent?.trim() || '0');
  const fromColOff = Number(firstChildLocal(fromEl, 'colOff')?.textContent?.trim() || '0');

  if (!Number.isFinite(fromRow) || !Number.isFinite(fromCol)) return null;

  const toEl = firstChildLocal(anchor, 'to');
  if (!toEl) {
    return { row: fromRow, col: fromCol };
  }

  const toRow = Number(firstChildLocal(toEl, 'row')?.textContent?.trim());
  const toCol = Number(firstChildLocal(toEl, 'col')?.textContent?.trim());
  const toRowOff = Number(firstChildLocal(toEl, 'rowOff')?.textContent?.trim() || '0');
  const toColOff = Number(firstChildLocal(toEl, 'colOff')?.textContent?.trim() || '0');

  if (!Number.isFinite(toRow) || !Number.isFinite(toCol)) {
    return { row: fromRow, col: fromCol };
  }

  // Approximate midpoint row/col when an image spans multiple cells or slightly crosses a top border
  let resolvedRow = fromRow;
  if (toRow > fromRow) {
    if (toRow - fromRow === 1 && toRowOff <= 45000) {
      // Bottom edge ends right at the boundary of fromRow -> belongs to fromRow
      resolvedRow = fromRow;
    } else if (toRow - fromRow === 1 && fromRowOff > 220000 && toRowOff > 120000) {
      // Started near the bottom of fromRow and extends substantially into toRow
      resolvedRow = toRow;
    } else if (toRow - fromRow >= 2) {
      resolvedRow = Math.floor((fromRow + toRow) / 2);
    }
  }

  let resolvedCol = fromCol;
  if (toCol > fromCol) {
    if (toCol - fromCol === 1 && toColOff <= 45000) {
      resolvedCol = fromCol;
    } else if (toCol - fromCol === 1 && fromColOff > 350000 && toColOff > 150000) {
      resolvedCol = toCol;
    } else if (toCol - fromCol >= 2) {
      resolvedCol = Math.floor((fromCol + toCol) / 2);
    }
  }

  return { row: resolvedRow, col: resolvedCol };
}

async function extractExcelImagesBySheet(
  buffer: ArrayBuffer,
  sheetIndex: number
): Promise<{
  byCell: Map<string, string>;
  byRowFallback: Map<number, string>;
  linkByCell: Map<string, string>;
  linkByRowFallback: Map<number, string>;
}> {
  const byCell = new Map<string, string>();
  const byRowFallback = new Map<number, string>();
  const linkByCell = new Map<string, string>();
  const linkByRowFallback = new Map<number, string>();

  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    return { byCell, byRowFallback, linkByCell, linkByRowFallback };
  }

  const mediaCache = new Map<string, string>();
  const loadMediaDataUri = async (mediaPath: string): Promise<string | null> => {
    if (mediaCache.has(mediaPath)) return mediaCache.get(mediaPath)!;
    const file = zip.file(mediaPath);
    if (!file) return null;
    const bytes = await file.async('uint8array');
    const dataUri = uint8ToDataUri(bytes, mediaPath);
    mediaCache.set(mediaPath, dataUri);
    return dataUri;
  };

  // Resolve target worksheet path from xl/workbook.xml
  let sheetPath = `xl/worksheets/sheet${sheetIndex + 1}.xml`;
  const workbookFile = zip.file('xl/workbook.xml');
  if (workbookFile) {
    const wbDoc = parseXml(await workbookFile.async('string'));
    const wbRels = await readRelsMap(zip, 'xl/workbook.xml');
    const sheets = getElementsByLocalName(wbDoc, 'sheet');
    const targetSheet = sheets[sheetIndex];
    if (targetSheet) {
      const rId =
        targetSheet.getAttribute('r:id') ||
        targetSheet.getAttributeNS(
          'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
          'id'
        );
      if (rId && wbRels[rId]) {
        sheetPath = wbRels[rId].target;
      }
    }
  }

  const sheetRels = await readRelsMap(zip, sheetPath);

  // 1) Floating drawings (xl/drawings/drawing*.xml)
  const drawingTargets = Object.values(sheetRels)
    .filter((rel) => rel.type.includes('/drawing'))
    .map((rel) => rel.target);

  for (const drawingPath of drawingTargets) {
    const drawingFile = zip.file(drawingPath);
    if (!drawingFile) continue;
    const drawingDoc = parseXml(await drawingFile.async('string'));
    const drawingRels = await readRelsMap(zip, drawingPath);

    const anchors = [
      ...getElementsByLocalName(drawingDoc, 'twoCellAnchor'),
      ...getElementsByLocalName(drawingDoc, 'oneCellAnchor'),
    ];

    for (const anchor of anchors) {
      const pos = getAnchorRowCol(anchor);
      if (!pos) continue;

      // Capture hyperlink attached directly to the drawing/picture if present
      const hlink = getElementsByLocalName(anchor, 'hlinkClick')[0];
      const hlinkId = hlink ? getAttrEmbedId(hlink) : null;
      const hlinkUrl = hlinkId && drawingRels[hlinkId] ? drawingRels[hlinkId].target : '';
      if (hlinkUrl && /^https?:\/\//i.test(hlinkUrl)) {
        const key = `${pos.row}:${pos.col}`;
        if (!linkByCell.has(key)) linkByCell.set(key, hlinkUrl);
        if (!linkByRowFallback.has(pos.row)) linkByRowFallback.set(pos.row, hlinkUrl);
      }

      const blips = getElementsByLocalName(anchor, 'blip');
      for (const blip of blips) {
        const embedId = getAttrEmbedId(blip);
        if (!embedId || !drawingRels[embedId]) continue;
        const dataUri = await loadMediaDataUri(drawingRels[embedId].target);
        if (!dataUri) continue;

        const key = `${pos.row}:${pos.col}`;
        if (!byCell.has(key)) {
          byCell.set(key, dataUri);
        }
        if (!byRowFallback.has(pos.row)) {
          byRowFallback.set(pos.row, dataUri);
        }
        break;
      }
    }
  }

  // 2) Excel 365 "Place in Cell" RichData images & WPS DISPIMG
  const sheetFile = zip.file(sheetPath);
  if (sheetFile) {
    const sheetDoc = parseXml(await sheetFile.async('string'));
    const cells = getElementsByLocalName(sheetDoc, 'c');

    // 2a) Build RichData map: vm (1-based) -> media data URI
    const vmToDataUri = new Map<number, string>();
    const metaFile = zip.file('xl/metadata.xml');
    const richValFile = zip.file('xl/richData/rdrichvalue.xml');
    const richRelFile = zip.file('xl/richData/richValueRel.xml');

    if (metaFile && richValFile && richRelFile) {
      const metaDoc = parseXml(await metaFile.async('string'));
      const richValDoc = parseXml(await richValFile.async('string'));
      const richRelDoc = parseXml(await richRelFile.async('string'));
      const richRels = await readRelsMap(zip, 'xl/richData/richValueRel.xml');

      const relEntries = getElementsByLocalName(richRelDoc, 'rel');
      const relIdxToTarget: string[] = [];
      for (const relEl of relEntries) {
        const rId = getAttrEmbedId(relEl);
        relIdxToTarget.push(rId && richRels[rId] ? richRels[rId].target : '');
      }

      const rvEntries = getElementsByLocalName(richValDoc, 'rv');
      const rvIdxToMediaPath: string[] = [];
      for (const rv of rvEntries) {
        const vals = getElementsByLocalName(rv, 'v');
        let foundTarget = '';
        for (const v of vals) {
          const idx = Number(v.textContent?.trim());
          if (Number.isInteger(idx) && idx >= 0 && idx < relIdxToTarget.length && relIdxToTarget[idx]) {
            foundTarget = relIdxToTarget[idx];
            break;
          }
        }
        rvIdxToMediaPath.push(foundTarget);
      }

      const valueMetadata = firstChildLocal(metaDoc.documentElement, 'valueMetadata');
      if (valueMetadata) {
        const bks = getElementsByLocalName(valueMetadata, 'bk');
        for (let vmIdx = 0; vmIdx < bks.length; vmIdx++) {
          const rc = firstChildLocal(bks[vmIdx], 'rc');
          const rvIndex = Number(rc?.getAttribute('v'));
          if (Number.isInteger(rvIndex) && rvIdxToMediaPath[rvIndex]) {
            const dataUri = await loadMediaDataUri(rvIdxToMediaPath[rvIndex]);
            if (dataUri) {
              vmToDataUri.set(vmIdx + 1, dataUri);
            }
          }
        }
      }
    }

    // 2b) Build DISPIMG map: image ID -> media data URI
    const dispImgMap = new Map<string, string>();
    const cellImagesFile = zip.file('xl/cellimages.xml');
    if (cellImagesFile) {
      const ciDoc = parseXml(await cellImagesFile.async('string'));
      const ciRels = await readRelsMap(zip, 'xl/cellimages.xml');
      for (const cellImage of getElementsByLocalName(ciDoc, 'cellImage')) {
        const cNvPr = getElementsByLocalName(cellImage, 'cNvPr')[0];
        const blip = getElementsByLocalName(cellImage, 'blip')[0];
        const imgName = cNvPr?.getAttribute('name');
        const embedId = blip ? getAttrEmbedId(blip) : null;
        if (imgName && embedId && ciRels[embedId]) {
          const dataUri = await loadMediaDataUri(ciRels[embedId].target);
          if (dataUri) {
            dispImgMap.set(imgName, dataUri);
          }
        }
      }
    }

    if (vmToDataUri.size > 0 || dispImgMap.size > 0) {
      for (const cell of cells) {
        const ref = cell.getAttribute('r');
        if (!ref) continue;
        const coord = parseCellRef(ref);
        if (!coord) continue;

        let dataUri: string | undefined;

        const vmAttr = cell.getAttribute('vm');
        if (vmAttr) {
          dataUri = vmToDataUri.get(Number(vmAttr));
        }

        if (!dataUri && dispImgMap.size > 0) {
          const fText = firstChildLocal(cell, 'f')?.textContent || '';
          const vText = firstChildLocal(cell, 'v')?.textContent || '';
          const match = (fText || vText).match(/DISPIMG\s*\(\s*"([^"]+)"/i);
          if (match && dispImgMap.has(match[1])) {
            dataUri = dispImgMap.get(match[1]);
          }
        }

        if (dataUri) {
          const key = `${coord.row}:${coord.col}`;
          if (!byCell.has(key)) {
            byCell.set(key, dataUri);
          }
          if (!byRowFallback.has(coord.row)) {
            byRowFallback.set(coord.row, dataUri);
          }
        }
      }
    }
  }

  return { byCell, byRowFallback, linkByCell, linkByRowFallback };
}

interface ColumnMap {
  sl?: number;
  no?: number;
  desc?: number;
  loc?: number;
  tpi?: number;
  mpi?: number;
  c1?: number;
  c2?: number;
  qr?: number;
  link?: number;
}

function detectHeaderRow(rows: unknown[][]): {
  headerRowIndex: number;
  cols: ColumnMap;
} {
  const maxScan = Math.min(rows.length, 12);
  let bestIndex = 0;
  let bestScore = -1;
  let bestCols: ColumnMap = {};

  for (let r = 0; r < maxScan; r++) {
    const row = rows[r];
    if (!Array.isArray(row)) continue;

    const cols: ColumnMap = {};
    let score = 0;

    row.forEach((cell, c) => {
      const h = normalizeHeader(cell);
      if (!h) return;

      if (cols.sl === undefined && (h === 'sl' || h === 'slno' || h === 'serialno' || h === 'srno')) {
        cols.sl = c;
        score += 2;
      } else if (
        cols.no === undefined &&
        (h === 'eqptno' ||
          h === 'equipmentno' ||
          h === 'equipmentid' ||
          h === 'eqptid' ||
          h === 'assetno' ||
          h === 'fleetno' ||
          h === 'tagno')
      ) {
        cols.no = c;
        score += 3;
      } else if (
        cols.desc === undefined &&
        (h === 'description' || h === 'desc' || h === 'item' || h === 'equipmentdescription')
      ) {
        cols.desc = c;
        score += 2;
      } else if (cols.loc === undefined && (h === 'location' || h === 'loc' || h === 'site' || h === 'area')) {
        cols.loc = c;
        score += 2;
      } else if (cols.tpi === undefined && (h.startsWith('tpiexp') || h === 'tpi' || h.includes('tpivalid'))) {
        cols.tpi = c;
        score += 2;
      } else if (cols.mpi === undefined && (h.startsWith('mpiexp') || h === 'mpi' || h.includes('mpivalid'))) {
        cols.mpi = c;
        score += 2;
      } else if (
        cols.c1 === undefined &&
        (h.startsWith('cali1') || h.startsWith('cal1') || h === 'c1')
      ) {
        cols.c1 = c;
        score += 2;
      } else if (
        cols.c2 === undefined &&
        (h.startsWith('cali2') || h.startsWith('cal2') || h === 'c2')
      ) {
        cols.c2 = c;
        score += 2;
      } else if (cols.qr === undefined && (h === 'qrcode' || h === 'qr' || h === 'qrimage')) {
        cols.qr = c;
        score += 2;
      } else if (
        cols.link === undefined &&
        (h.includes('document') || h === 'link' || h === 'url' || h === 'qrlink')
      ) {
        cols.link = c;
        score += 1;
      }
    });

    if (score > bestScore) {
      bestScore = score;
      bestIndex = r;
      bestCols = cols;
    }
  }

  return { headerRowIndex: bestIndex, cols: bestCols };
}

export async function parseEquipmentExcelFile(file: File): Promise<ExcelImportResult> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: false });

  if (!workbook.SheetNames.length) {
    throw new Error('No worksheets found in the uploaded file.');
  }

  const sheetIndex = 0;
  const sheetName = workbook.SheetNames[sheetIndex];
  const worksheet = workbook.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
    header: 1,
    raw: true,
    defval: null,
  });

  if (rawRows.length === 0) {
    throw new Error('The uploaded worksheet is empty.');
  }

  const { headerRowIndex, cols } = detectHeaderRow(rawRows);
  if (cols.no === undefined && cols.desc === undefined) {
    throw new Error(
      'Could not find expected equipment columns (such as Eqpt.No, Description, Location, TPI-EXP, QR-CODE).'
    );
  }

  const { byCell, byRowFallback, linkByCell, linkByRowFallback } =
    await extractExcelImagesBySheet(buffer, sheetIndex);

  const range = worksheet['!ref'] ? XLSX.utils.decode_range(worksheet['!ref']) : { s: { r: 0, c: 0 } };
  const rowOffset = range.s.r;
  const colOffset = range.s.c;

  const records: EquipmentRecord[] = [];
  let qrCount = 0;
  let skippedRows = 0;

  for (let r = headerRowIndex + 1; r < rawRows.length; r++) {
    const row = rawRows[r];
    if (!Array.isArray(row)) {
      skippedRows++;
      continue;
    }

    const getCell = (colIdx?: number) =>
      colIdx !== undefined && colIdx < row.length ? row[colIdx] : null;

    const no = String(getCell(cols.no) ?? '').trim();
    const desc = String(getCell(cols.desc) ?? '').trim();
    const slRaw = String(getCell(cols.sl) ?? '').trim();
    const loc = String(getCell(cols.loc) ?? '').trim();

    if (!no && !desc) {
      skippedRows++;
      continue;
    }

    const actualRow = r + rowOffset;
    let qr = '';

    // 1. Prefer original embedded image anchored to the QR-CODE column of this exact row
    if (cols.qr !== undefined) {
      const actualQrCol = cols.qr + colOffset;
      qr = byCell.get(`${actualRow}:${actualQrCol}`) || '';

      // Also check if the QR cell itself contains a data:image URI string
      if (!qr) {
        const qrText = String(getCell(cols.qr) ?? '').trim();
        if (/^data:image\//i.test(qrText)) {
          qr = qrText;
        }
      }
    }

    // 2. Fall back to any embedded image anchored in this row
    if (!qr) {
      qr = byRowFallback.get(actualRow) || '';
    }

    if (qr) {
      qrCount++;
    }

    // Check explicit Documents link column, cell hyperlink, drawing hyperlink, QR image URL, or bundled match
    let link = cols.link !== undefined ? String(getCell(cols.link) ?? '').trim() : '';
    if (!link && cols.qr !== undefined) {
      const actualQrCol = cols.qr + colOffset;
      link = linkByCell.get(`${actualRow}:${actualQrCol}`) || '';
      if (!link) {
        const addr = XLSX.utils.encode_cell({ r: actualRow, c: actualQrCol });
        const cellObj = worksheet[addr] as (XLSX.CellObject & { l?: { Target?: string } }) | undefined;
        if (cellObj?.l?.Target) {
          link = cellObj.l.Target.trim();
        }
      }
    }
    if (!link && cols.no !== undefined) {
      const addr = XLSX.utils.encode_cell({ r: actualRow, c: cols.no + colOffset });
      const cellObj = worksheet[addr] as (XLSX.CellObject & { l?: { Target?: string } }) | undefined;
      if (cellObj?.l?.Target) {
        link = cellObj.l.Target.trim();
      }
    }
    if (!link) {
      link = linkByRowFallback.get(actualRow) || '';
    }
    if (!link && qr) {
      link = await decodeQrUrlFromDataUri(qr);
    }
    if (!link && no) {
      link = lookupBundledLink(no);
    }

    records.push({
      sl: slRaw || String(records.length + 1),
      no: no || `ITEM-${records.length + 1}`,
      desc: desc || 'Equipment item',
      loc: loc || 'UNASSIGNED',
      tpi: parseExcelDate(getCell(cols.tpi)),
      mpi: parseExcelDate(getCell(cols.mpi)),
      c1: parseExcelDate(getCell(cols.c1)),
      c2: parseExcelDate(getCell(cols.c2)),
      qr,
      link,
    });
  }

  if (records.length === 0) {
    throw new Error('No equipment rows were found below the header row.');
  }

  return {
    records,
    sheetName,
    qrCount,
    skippedRows,
    presentColumns: {
      sl: cols.sl !== undefined,
      no: cols.no !== undefined,
      desc: cols.desc !== undefined,
      loc: cols.loc !== undefined,
      tpi: cols.tpi !== undefined,
      mpi: cols.mpi !== undefined,
      c1: cols.c1 !== undefined,
      c2: cols.c2 !== undefined,
      qr: cols.qr !== undefined,
      link: cols.link !== undefined,
    },
  };
}
