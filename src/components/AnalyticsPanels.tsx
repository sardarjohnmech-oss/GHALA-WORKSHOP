import type { CertKey, EvaluatedEquipment } from '../types/equipment';
import { CERT_KEYS } from '../utils/certificateUtils';

interface AnalyticsPanelsProps {
  baseList: EvaluatedEquipment[];
  activeCert: '' | CertKey;
  activeLoc: string;
  onSelectCert: (cert: '' | CertKey) => void;
  onSelectLoc: (loc: string) => void;
}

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
    <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-3.5 mb-5">
      <section className="bg-white rounded-xl px-[18px] py-4 shadow-[0_6px_20px_rgba(10,92,22,0.125)]">
        <h2 className="text-base font-bold text-[#0a5c16] m-0 mb-3">
          Status by certificate
        </h2>
        <div>
          {certRows.map((row) => {
            const isSelected = activeCert === row.key;
            return (
              <div
                key={row.key}
                className="grid grid-cols-[96px_1fr_40px] gap-2.5 items-center my-2 text-[0.92rem]"
              >
                <button
                  type="button"
                  onClick={() => onSelectCert(isSelected ? '' : row.key)}
                  aria-pressed={isSelected}
                  className={`text-left cursor-pointer truncate bg-transparent border-0 p-0 transition-colors ${
                    isSelected
                      ? 'font-bold text-[#108820] underline underline-offset-2'
                      : 'text-[#14261b] hover:text-[#108820]'
                  }`}
                >
                  {row.label}
                </button>
                <div
                  className="flex h-4 rounded-full overflow-hidden bg-[#eef1ee]"
                  title={`Valid ${row.counts.ok} / Soon ${row.counts.soon} / Expired ${row.counts.exp}`}
                >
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
                <span className="text-right font-bold tabular-nums">{row.total}</span>
              </div>
            );
          })}
        </div>
        <div className="flex gap-3.5 flex-wrap mt-2.5 text-[0.85rem] text-[#506357]">
          <span className="inline-flex items-center">
            <i className="inline-block w-2.5 h-2.5 rounded-full mr-1.5 bg-[#108820] not-italic" />
            Valid
          </span>
          <span className="inline-flex items-center">
            <i className="inline-block w-2.5 h-2.5 rounded-full mr-1.5 bg-[#e0821a] not-italic" />
            Expiring soon
          </span>
          <span className="inline-flex items-center">
            <i className="inline-block w-2.5 h-2.5 rounded-full mr-1.5 bg-[#c62828] not-italic" />
            Expired
          </span>
        </div>
      </section>

      <section className="bg-white rounded-xl px-[18px] py-4 shadow-[0_6px_20px_rgba(10,92,22,0.125)]">
        <h2 className="text-base font-bold text-[#0a5c16] m-0 mb-3">
          Equipment by location (click to filter)
        </h2>
        <div>
          {topLocations.length > 0 ? (
            topLocations.map(([loc, count]) => {
              const isSelected = activeLoc === loc;
              return (
                <div
                  key={loc}
                  className="grid grid-cols-[150px_1fr_40px] sm:grid-cols-[170px_1fr_40px] gap-2.5 items-center my-2 text-[0.92rem]"
                >
                  <button
                    type="button"
                    title={loc}
                    aria-pressed={isSelected}
                    onClick={() => onSelectLoc(isSelected ? '' : loc)}
                    className={`text-left cursor-pointer truncate bg-transparent border-0 p-0 transition-colors ${
                      isSelected
                        ? 'font-bold text-[#108820] underline underline-offset-2'
                        : 'text-[#14261b] hover:text-[#108820]'
                    }`}
                  >
                    {loc}
                  </button>
                  <div className="flex h-4 rounded-full overflow-hidden bg-[#eef1ee]">
                    <i
                      className="block h-full not-italic bg-[#2f9e86]"
                      style={{ width: `${(count / maxLocationCount) * 100}%` }}
                    />
                  </div>
                  <span className="text-right font-bold tabular-nums">{count}</span>
                </div>
              );
            })
          ) : (
            <p className="text-[#506357] text-[0.9rem] m-0">
              No data for these filters.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
