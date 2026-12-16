import jsQR from 'jsqr';
import { EQUIPMENT_DATA } from '../data/equipmentData';
import { normalizeText } from './certificateUtils';

interface BarcodeDetectorResult {
  rawValue?: string;
}

interface BarcodeDetectorInstance {
  detect: (source: ImageBitmapSource) => Promise<BarcodeDetectorResult[]>;
}

interface BarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): BarcodeDetectorInstance;
}

const qrUrlCache = new Map<string, string>();

let bundledLinkByEqpt: Map<string, string> | null = null;

function getBundledLinkMap(): Map<string, string> {
  if (bundledLinkByEqpt) return bundledLinkByEqpt;
  bundledLinkByEqpt = new Map<string, string>();
  for (const record of EQUIPMENT_DATA) {
    if (record.link) {
      const key = normalizeText(record.no);
      if (key && !bundledLinkByEqpt.has(key)) {
        bundledLinkByEqpt.set(key, record.link);
      }
    }
  }
  return bundledLinkByEqpt;
}

export function lookupBundledLink(eqptNo: string): string {
  const key = normalizeText(eqptNo);
  if (!key) return '';
  return getBundledLinkMap().get(key) || '';
}

function normalizeQrUrl(rawValue: string | null | undefined): string {
  const trimmed = String(rawValue ?? '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/|$)/i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return '';
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load QR image'));
    img.src = src;
  });
}

function tryJsQrPass(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  threshold?: number
): string {
  const imgData = ctx.getImageData(0, 0, width, height);
  if (threshold !== undefined) {
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      const v = lum < threshold ? 0 : 255;
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
      d[i + 3] = 255;
    }
  }
  const result = jsQR(imgData.data, width, height, {
    inversionAttempts: 'attemptBoth',
  });
  return result?.data ? normalizeQrUrl(result.data) : '';
}

export async function decodeQrUrlFromDataUri(qrSrc: string): Promise<string> {
  if (!qrSrc) return '';
  if (qrUrlCache.has(qrSrc)) {
    return qrUrlCache.get(qrSrc)!;
  }

  let decodedUrl = '';

  try {
    const img = await loadImageElement(qrSrc);
    const naturalW = img.naturalWidth || img.width || 300;
    const naturalH = img.naturalHeight || img.height || 300;

    // 1. Try native BarcodeDetector first when available
    const Detector = (window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor })
      .BarcodeDetector;
    if (Detector) {
      try {
        const detector = new Detector({ formats: ['qr_code'] });
        const detected = await detector.detect(img);
        for (const item of detected) {
          const url = normalizeQrUrl(item.rawValue);
          if (url) {
            decodedUrl = url;
            break;
          }
        }
      } catch {
        // Fall back to jsQR
      }
    }

    // 2. Cross-browser jsQR passes (native size, padded/thresholded, and upscaled)
    if (!decodedUrl) {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        const scales = naturalW < 240 ? [2, 1] : [1, 1.5];
        for (const scale of scales) {
          const pad = 16;
          const drawW = Math.round(naturalW * scale);
          const drawH = Math.round(naturalH * scale);
          canvas.width = drawW + pad * 2;
          canvas.height = drawH + pad * 2;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(img, pad, pad, drawW, drawH);

          decodedUrl =
            tryJsQrPass(ctx, canvas.width, canvas.height) ||
            tryJsQrPass(ctx, canvas.width, canvas.height, 128) ||
            tryJsQrPass(ctx, canvas.width, canvas.height, 96);

          if (decodedUrl) break;
        }
      }
    }
  } catch {
    decodedUrl = '';
  }

  qrUrlCache.set(qrSrc, decodedUrl);
  return decodedUrl;
}
