import { Pencil, Trash2 } from 'lucide-react';
import type { CertStatus, EvaluatedEquipment } from '../types/equipment';
import {
  CERT_KEYS,
  formatDateDisplay,
  formatRelativeDays,
} from '../utils/certificateUtils';
import { StatusPill } from './StatusPill';

const DATE_TEXT_COLOR: Record<Exclude<CertStatus, 'none'>, string> = {
  exp: '#c62828',
  soon: '#b45f06',
  ok: '#108820',
};

interface EquipmentTableProps {
  rows: EvaluatedEquipment[];
  isAdminUnlocked: boolean;
  onSelect: (item: EvaluatedEquipment) => void;
  onEdit: (item: EvaluatedEquipment) => void;
  onDelete: (item: EvaluatedEquipment) => void;
  onResetFilters: () => void;
}

export function EquipmentTable({
  rows,
  isAdminUnlocked,
  onSelect,
  onEdit,
  onDelete,
  onResetFilters,
}: EquipmentTableProps) {
  const headings = [
    'QR',
    'Sl.',
    'Eqpt. No.',
    'Description',
    'Location',
    'TPI-EXP',
    'MPI-EXP',
    'CALI 1-EXP',
    'CALI 2-EXP',
    'Status',
    ...(isAdminUnlocked ? ['Actions'] : []),
  ];

  return (
    <div className="bg-white rounded-xl shadow-[0_6px_20px_rgba(10,92,22,0.125)] overflow-x-auto">
      <table
        className={`border-collapse w-full ${
          isAdminUnlocked ? 'min-w-[1060px]' : 'min-w-[980px]'
        }`}
      >
        <thead>
          <tr>
            {headings.map((heading) => (
              <th
                key={heading}
                scope="col"
                className="bg-[#0a5c16] text-white text-left text-[0.82rem] tracking-[0.03em] px-3 py-[11px] sticky top-0 z-10 whitespace-nowrap font-bold"
              >
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((entry) => {
            const { item, allCerts, status } = entry;
            return (
              <tr
                key={`${entry.index}-${item.sl}-${item.no}`}
                tabIndex={0}
                onClick={() => onSelect(entry)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(entry);
                  }
                }}
                className="cursor-pointer odd:bg-white even:bg-[#f6fbf7] hover:bg-[#e3f4e5] transition-colors"
              >
                <td className="px-3 py-[9px] border-t border-[#cfe3d5] align-middle">
                  {item.qr ? (
                    <img
                      src={item.qr}
                      alt={`QR ${item.no}`}
                      loading="lazy"
                      className="w-[46px] h-[46px] object-contain block border border-[#cfe3d5] rounded bg-white"
                    />
                  ) : (
                    <span className="text-[#9aa79f] text-xs">&ndash;</span>
                  )}
                </td>
                <td className="px-3 py-[9px] border-t border-[#cfe3d5] align-middle text-[0.93rem] tabular-nums">
                  {item.sl}
                </td>
                <td className="px-3 py-[9px] border-t border-[#cfe3d5] align-middle text-[0.93rem] font-bold text-[#0a5c16] max-w-[200px] break-words">
                  {item.no}
                </td>
                <td className="px-3 py-[9px] border-t border-[#cfe3d5] align-middle text-[0.93rem]">
                  {item.desc}
                </td>
                <td className="px-3 py-[9px] border-t border-[#cfe3d5] align-middle text-[0.93rem]">
                  {item.loc}
                </td>
                {CERT_KEYS.map(([certKey]) => {
                  const cert = allCerts.find((c) => c.key === certKey);
                  if (!cert) {
                    return (
                      <td
                        key={certKey}
                        className="px-3 py-[9px] border-t border-[#cfe3d5] align-middle text-[0.93rem] whitespace-nowrap text-[#9aa79f]"
                      >
                        &ndash;
                      </td>
                    );
                  }
                  return (
                    <td
                      key={certKey}
                      className="px-3 py-[9px] border-t border-[#cfe3d5] align-middle text-[0.93rem] whitespace-nowrap font-semibold tabular-nums"
                      style={{ color: DATE_TEXT_COLOR[cert.status] }}
                    >
                      {formatDateDisplay(cert.date)}
                      <small className="block text-[#506357] font-normal text-[0.76rem]">
                        {formatRelativeDays(cert.days)}
                      </small>
                    </td>
                  );
                })}
                <td className="px-3 py-[9px] border-t border-[#cfe3d5] align-middle">
                  <StatusPill status={status} />
                </td>
                {isAdminUnlocked && (
                  <td
                    className="px-3 py-[9px] border-t border-[#cfe3d5] align-middle whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                    onKeyDown={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onEdit(entry)}
                        aria-label={`Edit ${item.no}`}
                        title="Edit equipment"
                        className="inline-flex items-center justify-center w-8 h-8 cursor-pointer bg-white hover:bg-[#e1f4e5] text-[#0a5c16] rounded-md border border-[#cfe3d5] hover:border-[#108820] transition-colors"
                      >
                        <Pencil className="w-4 h-4 shrink-0" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(entry)}
                        aria-label={`Delete ${item.no}`}
                        title="Delete equipment"
                        className="inline-flex items-center justify-center w-8 h-8 cursor-pointer bg-white hover:bg-[#fde6e6] text-[#c62828] rounded-md border border-[#cfe3d5] hover:border-[#c62828] transition-colors"
                      >
                        <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>

      {rows.length === 0 && (
        <div className="p-9 text-center text-[#506357]">
          <p className="m-0 mb-3">No equipment matches these filters.</p>
          <button
            type="button"
            onClick={onResetFilters}
            className="font-semibold cursor-pointer bg-white text-[#108820] hover:bg-[#eef6f0] px-4 py-2 rounded-lg border-2 border-[#108820] transition-colors"
          >
            Reset filters
          </button>
        </div>
      )}
    </div>
  );
}
