import type { CertStatus } from '../types/equipment';
import { STATUS_LABEL } from '../utils/certificateUtils';

const PILL_STYLE: Record<CertStatus, { bg: string; color: string }> = {
  ok: { bg: '#e1f4e5', color: '#108820' },
  soon: { bg: '#ffefd2', color: '#b45f06' },
  exp: { bg: '#fde6e6', color: '#c62828' },
  none: { bg: '#eef1ee', color: '#6b7a70' },
};

interface StatusPillProps {
  status: CertStatus;
}

export function StatusPill({ status }: StatusPillProps) {
  const style = PILL_STYLE[status];
  return (
    <span
      className="inline-block font-bold text-[0.78rem] px-[11px] py-[3px] rounded-full whitespace-nowrap"
      style={{ backgroundColor: style.bg, color: style.color }}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}
