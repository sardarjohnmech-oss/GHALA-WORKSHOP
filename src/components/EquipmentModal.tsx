import { AlertTriangle, CheckCircle2, MinusCircle, ShieldCheck, XCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { CertStatus, EquipmentRecord, ExpiryWindow } from '../types/equipment';
import {
  downloadOriginalQrImage,
  evaluateCerts,
  formatDateDisplay,
  formatRelativeDays,
  getOverallStatus,
} from '../utils/certificateUtils';
import { decodeQrUrlFromDataUri, lookupBundledLink } from '../utils/qrDecoder';

const DATE_TEXT_COLOR: Record<Exclude<CertStatus, 'none'>, string> = {
  exp: '#c62828',
  soon: '#b45f06',
  ok: '#111b15',
};

const PLAQUE_STATUS_CONFIG: Record<
  CertStatus,
  { label: string; bg: string }
> = {
  ok: { label: 'VALID', bg: '#108820' },
  soon: { label: 'EXPIRING SOON', bg: '#d97706' },
  exp: { label: 'EXPIRED', bg: '#c62828' },
  none: { label: 'NO EXPIRY', bg: '#6b7a70' },
};

function PlaqueStatusIcon({ status }: { status: CertStatus }) {
  if (status === 'ok') return <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />;
  if (status === 'soon') return <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />;
  if (status === 'exp') return <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />;
  return <MinusCircle className="w-4 h-4 shrink-0" aria-hidden="true" />;
}

function CornerGrommet({ positionClass }: { positionClass: string }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute ${positionClass} z-20 w-6 h-6 rounded-full flex items-center justify-center shadow-[0_2px_4px_rgba(0,0,0,0.35),inset_0_1px_1px_rgba(255,255,255,0.85)]`}
      style={{
        background:
          'radial-gradient(circle at 35% 30%, #f4e6ba 0%, #c8a65a 48%, #7d622a 100%)',
        border: '1px solid #6b5322',
      }}
    >
      <span className="w-2.5 h-2.5 rounded-full bg-[#e6ebe8] border border-[#5f4b20] shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)]" />
    </span>
  );
}

interface EquipmentModalProps {
  item: EquipmentRecord | null;
  windowDays: ExpiryWindow;
  onClose: () => void;
  onLinkResolved?: (item: EquipmentRecord, link: string) => void;
}

export function EquipmentModal({
  item,
  windowDays,
  onClose,
  onLinkResolved,
}: EquipmentModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [resolvedLink, setResolvedLink] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (item) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [item]);

  useEffect(() => {
    let cancelled = false;
    if (!item || item.link) {
      setResolvedLink('');
      return;
    }

    const immediateFallback = lookupBundledLink(item.no);
    if (immediateFallback) {
      setResolvedLink(immediateFallback);
    } else {
      setResolvedLink('');
    }

    if (item.qr) {
      decodeQrUrlFromDataUri(item.qr).then((decoded) => {
        if (cancelled) return;
        const finalUrl = decoded || immediateFallback;
        if (finalUrl) {
          setResolvedLink(finalUrl);
          onLinkResolved?.(item, finalUrl);
        }
      });
    } else if (immediateFallback) {
      onLinkResolved?.(item, immediateFallback);
    }

    return () => {
      cancelled = true;
    };
  }, [item, onLinkResolved]);

  const certs = item ? evaluateCerts(item, windowDays) : [];
  const overallStatus = getOverallStatus(certs);
  const statusBadge = PLAQUE_STATUS_CONFIG[overallStatus];
  const effectiveLink = item?.link || resolvedLink;
  const shortLink = effectiveLink ? effectiveLink.replace(/^https?:\/\//i, '') : '';

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="dTitle"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          onClose();
        }
      }}
      className="m-auto border border-[#cfd8d2] rounded-[20px] p-3.5 sm:p-4 w-[min(880px,95vw)] max-w-[880px] shadow-[0_24px_64px_rgba(0,0,0,0.45)] text-[#14261b] bg-[#f4f6f5] relative overflow-hidden"
    >
      <CornerGrommet positionClass="top-1.5 left-1.5" />
      <CornerGrommet positionClass="top-1.5 right-1.5" />
      <CornerGrommet positionClass="bottom-1.5 left-1.5" />
      <CornerGrommet positionClass="bottom-1.5 right-1.5" />

      <div className="border-[2.5px] border-[#108820] rounded-xl bg-white overflow-hidden">
        <div
          className="text-white px-12 py-3.5 sm:py-4 relative flex items-center justify-center"
          style={{
            background: 'linear-gradient(180deg, #148024 0%, #0b6318 100%)',
          }}
        >
          <h3
            id="dTitle"
            className="m-0 text-[1.35rem] sm:text-[1.65rem] font-bold tracking-[0.01em] text-center"
          >
            Equipment Detail
          </h3>

          <ShieldCheck
            className="hidden sm:block w-6 h-6 text-[#b9e6c1]/75 absolute right-12 bottom-2.5 pointer-events-none"
            aria-hidden="true"
          />

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="noprint cursor-pointer text-[1.5rem] leading-none w-8 h-8 text-center rounded-lg bg-transparent border-0 text-white/90 hover:text-white hover:bg-white/15 focus-visible:outline-[3px] focus-visible:outline-white flex items-center justify-center absolute right-3 top-1/2 -translate-y-1/2"
          >
            &times;
          </button>
        </div>

        {item && (
          <div className="grid grid-cols-1 md:grid-cols-[1fr_290px] bg-white">
            <div className="px-6 sm:px-8 py-6 flex flex-col justify-center gap-3.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-extrabold tracking-[0.02em] text-[0.98rem] sm:text-[1.08rem] uppercase text-[#111b15]">
                  EQUIPMENT ID:
                </span>
                <span className="inline-block bg-[#108820] text-white font-bold text-[1.05rem] sm:text-[1.15rem] px-3.5 py-1 rounded-md break-words max-w-full shadow-xs">
                  {item.no}
                </span>
              </div>

              <div className="text-[0.98rem] sm:text-[1.06rem] font-bold uppercase text-[#111b15] leading-snug">
                <span className="font-extrabold">ITEM:</span> {item.desc}
              </div>

              <div className="text-[0.98rem] sm:text-[1.06rem] font-bold uppercase text-[#111b15] leading-snug">
                <span className="font-extrabold">LOCATION:</span> {item.loc}
              </div>

              <div className="text-[0.98rem] sm:text-[1.06rem] font-bold uppercase text-[#111b15] tabular-nums">
                <span className="font-extrabold">SL. NO.:</span> {item.sl}
              </div>

              {certs.length > 0 ? (
                <div className="flex flex-col gap-1.5">
                  {certs.map((cert) => (
                    <div
                      key={cert.key}
                      className="text-[0.98rem] sm:text-[1.06rem] font-bold uppercase leading-snug tabular-nums"
                    >
                      <span className="font-extrabold text-[#111b15]">
                        {cert.label} {cert.status === 'exp' ? 'EXPIRED ON' : 'VALID UNTIL'}:
                      </span>{' '}
                      <span style={{ color: DATE_TEXT_COLOR[cert.status] }}>
                        {formatDateDisplay(cert.date)}
                      </span>{' '}
                      <span className="text-[0.82rem] font-semibold normal-case text-[#506357]">
                        ({formatRelativeDays(cert.days)})
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-[0.95rem] font-semibold text-[#506357]">
                  <span className="font-extrabold uppercase text-[#111b15]">CERTIFICATES:</span>{' '}
                  No certificate dates on record.
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <span className="font-extrabold tracking-[0.02em] text-[0.98rem] sm:text-[1.08rem] uppercase text-[#111b15]">
                  STATUS:
                </span>
                <span
                  className="inline-flex items-center gap-1.5 text-white font-extrabold text-[0.92rem] sm:text-[0.98rem] tracking-[0.03em] px-3.5 py-1.5 rounded-md shadow-xs whitespace-nowrap"
                  style={{ backgroundColor: statusBadge.bg }}
                >
                  <PlaqueStatusIcon status={overallStatus} />
                  {statusBadge.label}
                </span>

                <div className="noprint flex flex-wrap items-center gap-1.5">
                  {effectiveLink ? (
                    <a
                      href={effectiveLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[0.78rem] font-semibold no-underline cursor-pointer bg-[#108820] hover:bg-[#0a5c16] text-white px-2.5 py-1.5 rounded border border-[#108820] hover:border-[#0a5c16] inline-block transition-colors whitespace-nowrap"
                    >
                      Open documents
                    </a>
                  ) : (
                    <button
                      type="button"
                      disabled
                      title="No document link found in Excel sheet or QR code"
                      className="text-[0.78rem] font-semibold bg-[#eef1ee] text-[#6b7a70] px-2.5 py-1.5 rounded border border-[#cfe3d5] cursor-not-allowed whitespace-nowrap"
                    >
                      Open documents
                    </button>
                  )}
                  {item.qr && (
                    <button
                      type="button"
                      onClick={() => downloadOriginalQrImage(item.qr, item.no)}
                      className="text-[0.78rem] font-semibold cursor-pointer bg-white hover:bg-[#eef6f0] text-[#108820] px-2.5 py-1.5 rounded border border-[#cfe3d5] hover:border-[#108820] inline-block transition-colors whitespace-nowrap"
                    >
                      Download QR
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="text-[0.78rem] font-semibold cursor-pointer bg-white hover:bg-[#eef6f0] text-[#108820] px-2.5 py-1.5 rounded border border-[#cfe3d5] hover:border-[#108820] inline-block transition-colors whitespace-nowrap"
                  >
                    Print
                  </button>
                </div>
              </div>
            </div>

            <div className="border-t md:border-t-0 md:border-l border-[#d1ddd5] px-6 py-6 flex flex-col items-center justify-center gap-3 bg-white">
              {item.qr ? (
                <>
                  <div className="border border-[#cfe3d5] rounded-xl p-2 bg-white shadow-xs flex items-center justify-center">
                    <img
                      src={item.qr}
                      alt={`QR code for ${item.no}`}
                      className="max-w-[216px] max-h-[216px] w-auto h-auto object-contain block bg-white"
                    />
                  </div>
                  <p className="m-0 text-[0.92rem] font-medium text-[#14261b] text-center leading-snug">
                    Scan for inspection records
                    {shortLink && (
                      <span className="block text-[0.86rem] text-[#506357] mt-0.5 break-all">
                        ({shortLink})
                      </span>
                    )}
                  </p>
                </>
              ) : (
                <p className="m-0 text-[0.85rem] text-[#506357] text-center">
                  No QR code on file.
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}
