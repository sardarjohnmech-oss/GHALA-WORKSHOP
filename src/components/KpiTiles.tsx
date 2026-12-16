import type { CertStatus, ExpiryWindow } from '../types/equipment';

type TileStatus = '' | Exclude<CertStatus, 'none'>;

interface KpiTilesProps {
  total: number;
  validCount: number;
  soonCount: number;
  expiredCount: number;
  windowDays: ExpiryWindow;
  activeStatus: TileStatus;
  onToggleStatus: (status: TileStatus) => void;
}

export function KpiTiles({
  total,
  validCount,
  soonCount,
  expiredCount,
  windowDays,
  activeStatus,
  onToggleStatus,
}: KpiTilesProps) {
  const tiles: Array<{
    status: TileStatus;
    label: string;
    count: number;
    accent: string;
  }> = [
    { status: '', label: 'Total equipment', count: total, accent: '#2f9e86' },
    { status: 'ok', label: 'Valid', count: validCount, accent: '#108820' },
    {
      status: 'soon',
      label: `Expiring within ${windowDays} days`,
      count: soonCount,
      accent: '#e0821a',
    },
    { status: 'exp', label: 'Expired', count: expiredCount, accent: '#c62828' },
  ];

  return (
    <section aria-label="Certificate status summary" className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 my-5">
      {tiles.map((tile) => {
        const isActive = activeStatus === tile.status;
        return (
          <button
            key={tile.status || 'all'}
            type="button"
            aria-pressed={isActive}
            onClick={() =>
              onToggleStatus(isActive && tile.status !== '' ? '' : tile.status)
            }
            className="text-left cursor-pointer bg-white rounded-xl px-[18px] py-4 border-t-[6px] transition-shadow block"
            style={{
              borderTopColor: tile.accent,
              boxShadow: isActive
                ? `0 0 0 3px ${tile.accent}, 0 6px 20px rgba(10, 92, 22, 0.125)`
                : '0 6px 20px rgba(10, 92, 22, 0.125)',
            }}
          >
            <b
              className="block text-[2.1rem] leading-[1.1] font-bold tabular-nums"
              style={{ color: tile.accent }}
            >
              {tile.count}
            </b>
            <span className="text-[#506357] font-semibold text-[0.92rem]">
              {tile.label}
            </span>
          </button>
        );
      })}
    </section>
  );
}
