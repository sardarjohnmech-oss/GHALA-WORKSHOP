import {
  Boxes,
  Building2,
  Gauge,
  MapPin,
  PackageCheck,
  ScanSearch,
  ShieldCheck,
  SlidersHorizontal,
  Truck,
  Warehouse,
  Wrench,
} from 'lucide-react';
import type { CertKey, EvaluatedEquipment } from '../types/equipment';
import { CERT_KEYS } from '../utils/certificateUtils';

interface AnalyticsPanelsProps {
  baseList: EvaluatedEquipment[];
  activeCert: '' | CertKey;
  activeLoc: string;
  onSelectCert: (cert: '' | CertKey) => void;
  onSelectLoc: (loc: string) => void;
}

const CERT_CARD_THEME: Record<
  CertKey,
  {
    arch: string;
    text: string;
    Icon: typeof ShieldCheck;
  }
> = {
  tpi: {
    arch: '#4da3ff',
    text: '#2563eb',
    Icon: ShieldCheck,
  },
  mpi: {
    arch: '#fb9b3e',
    text: '#c26a08',
    Icon: ScanSearch,
  },
  c1: {
    arch: '#f26b6b',
    text: '#dc2626',
    Icon: Gauge,
  },
  c2: {
    arch: '#14c4c4',
    text: '#0d9488',
    Icon: SlidersHorizontal,
  },
};

const LOCATION_GAUGE_THEMES = [
  {
    top: '#a9eef4',
    bottom: '#008b99',
    accent: '#007b8a',
    Icon: Warehouse,
  },
  {
    top: '#d4f279',
    bottom: '#0b8719',
    accent: '#0a7316',
    Icon: Wrench,
  },
  {
    top: '#cbb5f5',
    bottom: '#2b1c63',
    accent: '#4d3891',
    Icon: Boxes,
  },
  {
    top: '#ffe44d',
    bottom: '#e63900',
    accent: '#c74b00',
    Icon: Building2,
  },
  {
    top: '#b3dcff',
    bottom: '#1258c4',
    accent: '#1557b8',
    Icon: Truck,
  },
  {
    top: '#a7f3d0',
    bottom: '#0f766e',
    accent: '#0f766e',
    Icon: PackageCheck,
  },
  {
    top: '#ffc2c2',
    bottom: '#c62828',
    accent: '#b71c1c',
    Icon: MapPin,
  },
];

const TICK_POSITIONS = Array.from({ length: 19 }, (_, idx) => idx);

export function AnalyticsPanels({
  baseList,
  activeCert,
  activeLoc,
  onSelectCert,
  onSelectLoc,
}: AnalyticsPanelsProps) {
  const certRows = CERT_KEYS.map(([key, label]) => {
    const counts = { exp: 0, soon: 0, ok: 0 };
    for (const entry of baseList) {
      const found = entry.allCerts.find((c) => c.key === key);
      if (found) {
        counts[found.status] += 1;
      }
    }
    const total = counts.exp + counts.soon + counts.ok;
    const pct = (count: number) => (total > 0 ? `${(count / total) * 100}%` : '0%');
    return { key, label, counts, total, pct };
  });

  const locationCounts: Record<string, number> = {};
  for (const entry of baseList) {
    locationCounts[entry.item.loc] = (locationCounts[entry.item.loc] || 0) + 1;
  }
  const topLocations = Object.entries(locationCounts)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 7);
  const maxLocationCount = topLocations.length > 0 ? topLocations[0][1] : 1;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1.15fr_1.15fr] gap-3.5 mb-5 items-stretch">
      <section className="bg-white rounded-xl px-[18px] py-4 shadow-[0_6px_20px_rgba(10,92,22,0.125)] flex flex-col justify-between">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <h2 className="text-base font-bold text-[#0a5c16] m-0">
            Status by certificate
          </h2>
          <div className="flex gap-3 flex-wrap text-[0.78rem] text-[#506357]">
            <span className="inline-flex items-center">
              <i className="inline-block w-2.5 h-2.5 rounded-full mr-1 bg-[#108820] not-italic" />
              Valid
            </span>
            <span className="inline-flex items-center">
              <i className="inline-block w-2.5 h-2.5 rounded-full mr-1 bg-[#e0821a] not-italic" />
              Expiring soon
            </span>
            <span className="inline-flex items-center">
              <i className="inline-block w-2.5 h-2.5 rounded-full mr-1 bg-[#c62828] not-italic" />
              Expired
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-9 pt-8 pb-1 flex-1 items-stretch">
          {certRows.map((row) => {
            const isSelected = activeCert === row.key;
            const theme = CERT_CARD_THEME[row.key];
            const Icon = theme.Icon;

            return (
              <button
                key={row.key}
                type="button"
                onClick={() => onSelectCert(isSelected ? '' : row.key)}
                aria-pressed={isSelected}
                title={`${row.label}: Valid ${row.counts.ok}, Expiring soon ${row.counts.soon}, Expired ${row.counts.exp} — click to filter`}
                className={`group relative flex flex-col items-center text-center rounded-2xl px-2.5 pt-12 pb-4 cursor-pointer transition-all duration-200 border ${
                  isSelected
                    ? 'bg-[#f0faf2] border-[#108820] ring-2 ring-[#108820]/35 shadow-[-4px_8px_18px_rgba(16,136,32,0.18)] -translate-y-0.5'
                    : 'bg-[#f7f9f8] hover:bg-white border-[#e4ece6] shadow-[-6px_8px_18px_rgba(15,23,42,0.08)] hover:-translate-y-0.5 hover:shadow-[-6px_12px_22px_rgba(15,23,42,0.12)]'
                }`}
              >
                {/* Top semi-circular colored arch */}
                <span
                  aria-hidden="true"
                  className="absolute -top-[22px] left-1/2 -translate-x-1/2 w-[74px] h-[37px] rounded-t-full pointer-events-none"
                  style={{ backgroundColor: theme.arch }}
                />

                {/* Top overlapping circular count badge */}
                <span className="absolute -top-[15px] left-1/2 -translate-x-1/2 w-[56px] h-[56px] rounded-full bg-[#f4f6f5] border-[3px] border-white shadow-[0_4px_10px_rgba(15,23,42,0.14)] flex items-center justify-center text-[1.2rem] font-extrabold text-[#14261b] tabular-nums">
                  {row.total}
                </span>

                {/* Domain Icon */}
                <Icon
                  className="w-6 h-6 mb-1.5 shrink-0 transition-transform duration-200 group-hover:scale-110"
                  style={{ color: theme.text }}
                  aria-hidden="true"
                />

                {/* Certificate Title */}
                <span
                  className="text-[0.86rem] font-extrabold tracking-[0.04em] uppercase mb-2"
                  style={{ color: theme.text }}
                >
                  {row.label}
                </span>

                {/* Proportion status bar */}
                <div className="w-full h-2 rounded-full overflow-hidden bg-[#e3ebe5] flex mb-2">
                  <i
                    className="block h-full not-italic"
                    style={{ width: row.pct(row.counts.ok), backgroundColor: '#108820' }}
                  />
                  <i
                    className="block h-full not-italic"
                    style={{ width: row.pct(row.counts.soon), backgroundColor: '#e0821a' }}
                  />
                  <i
                    className="block h-full not-italic"
                    style={{ width: row.pct(row.counts.exp), backgroundColor: '#c62828' }}
                  />
                </div>

                {/* Live status breakdown */}
                <div className="w-full text-[0.74rem] text-[#506357] tabular-nums space-y-0.5 mt-auto">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[#108820] font-semibold">Valid</span>
                    <span className="font-bold text-[#14261b]">{row.counts.ok}</span>
                  </div>
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[#b45f06] font-semibold">Soon</span>
                    <span className="font-bold text-[#14261b]">{row.counts.soon}</span>
                  </div>
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[#c62828] font-semibold">Expired</span>
                    <span className="font-bold text-[#14261b]">{row.counts.exp}</span>
                  </div>
                </div>

                {/* Bottom colored tab lip */}
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-1/2 -translate-x-1/2 w-14 h-[7px] rounded-t-md pointer-events-none"
                  style={{ backgroundColor: theme.arch }}
                />
              </button>
            );
          })}
        </div>
      </section>

      <section className="bg-white rounded-xl px-[18px] py-4 shadow-[0_6px_20px_rgba(10,92,22,0.125)] flex flex-col justify-between">
        <h2 className="text-base font-bold text-[#0a5c16] m-0 mb-3">
          Equipment by location (click to filter)
        </h2>

        {topLocations.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-[repeat(auto-fit,minmax(74px,1fr))] gap-2 pt-1 flex-1 items-stretch">
            {topLocations.map(([loc, count], idx) => {
              const isSelected = activeLoc === loc;
              const theme =
                LOCATION_GAUGE_THEMES[idx % LOCATION_GAUGE_THEMES.length];
              const LocIcon = theme.Icon;
              const ratio = maxLocationCount > 0 ? count / maxLocationCount : 0;
              const knobBottomPct = 16 + ratio * 68;

              return (
                <button
                  key={loc}
                  type="button"
                  title={`${loc}: ${count} equipment — click to filter`}
                  aria-pressed={isSelected}
                  onClick={() => onSelectLoc(isSelected ? '' : loc)}
                  className={`group flex flex-col items-center text-center px-1.5 py-2 rounded-xl cursor-pointer transition-all duration-200 border ${
                    isSelected
                      ? 'bg-[#f0faf2] border-[#108820] ring-2 ring-[#108820]/35 shadow-[0_6px_16px_rgba(16,136,32,0.14)]'
                      : 'bg-transparent hover:bg-[#f7faf8] border-transparent hover:border-[#dce6df]'
                  }`}
                >
                  {/* Top icon */}
                  <LocIcon
                    className="w-[18px] h-[18px] mb-2 shrink-0 transition-transform duration-200 group-hover:scale-110"
                    style={{ color: theme.accent }}
                    aria-hidden="true"
                  />

                  {/* Vertical gauge tube with flanking ruler ticks & sliding knob */}
                  <div className="relative flex items-center justify-center my-0.5">
                    {/* Left ruler ticks */}
                    <div
                      aria-hidden="true"
                      className="flex flex-col justify-between h-[136px] mr-1.5 py-1"
                    >
                      {TICK_POSITIONS.map((t) => (
                        <span
                          key={t}
                          className={`block h-[1px] bg-[#b9c4bd] ml-auto ${
                            t % 3 === 0 ? 'w-2' : 'w-1'
                          }`}
                        />
                      ))}
                    </div>

                    {/* White inset capsule track */}
                    <div className="relative p-[3px] rounded-full bg-white border border-[#dce6df] shadow-[inset_0_2px_6px_rgba(15,23,42,0.14),0_2px_5px_rgba(15,23,42,0.06)]">
                      <div
                        className="w-[18px] h-[138px] rounded-full"
                        style={{
                          background: `linear-gradient(180deg, ${theme.top} 0%, ${theme.bottom} 100%)`,
                        }}
                      />

                      {/* Sliding circular count knob */}
                      <span
                        className="absolute left-1/2 -translate-x-1/2 translate-y-1/2 w-[38px] h-[38px] rounded-full bg-white border-[3px] border-[#eef2ef] shadow-[0_4px_10px_rgba(15,23,42,0.22)] flex items-center justify-center text-[0.95rem] font-extrabold tabular-nums transition-transform duration-200 group-hover:scale-110"
                        style={{
                          bottom: `${knobBottomPct}%`,
                          color: theme.accent,
                        }}
                      >
                        {count}
                      </span>
                    </div>

                    {/* Right ruler ticks */}
                    <div
                      aria-hidden="true"
                      className="flex flex-col justify-between h-[136px] ml-1.5 py-1"
                    >
                      {TICK_POSITIONS.map((t) => (
                        <span
                          key={t}
                          className={`block h-[1px] bg-[#b9c4bd] mr-auto ${
                            t % 3 === 0 ? 'w-2' : 'w-1'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Upward triangle pointer */}
                  <span
                    aria-hidden="true"
                    className="mt-2 mb-1 w-0 h-0 border-l-[5px] border-r-[5px] border-b-[6px] border-l-transparent border-r-transparent"
                    style={{ borderBottomColor: theme.accent }}
                  />

                  {/* Location label */}
                  <span
                    className={`text-[0.68rem] font-extrabold uppercase tracking-tight leading-[1.18] line-clamp-2 break-words w-full ${
                      isSelected ? 'text-[#0a5c16]' : 'text-[#14261b]'
                    }`}
                  >
                    {loc}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <p className="text-[#506357] text-[0.9rem] m-0">
            No data for these filters.
          </p>
        )}
      </section>
    </div>
  );
}
