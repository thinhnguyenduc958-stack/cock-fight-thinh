import {RoosterId, RoosterUpgrades, StatKey} from '../types/game';
import {getEffectiveRoosterStats} from '../data/progression';

interface StatBarsProps {
  roosterId: RoosterId;
  upgrades: RoosterUpgrades;
  compact?: boolean;
}

const STAT_META: {key: StatKey; label: string; color: string; max: number}[] = [
  {key: 'power', label: 'Sức mạnh', color: 'bg-rose-500', max: 30},
  {key: 'speed', label: 'Tốc độ', color: 'bg-sky-500', max: 30},
  {key: 'defense', label: 'Phòng thủ', color: 'bg-emerald-500', max: 30},
  {key: 'energy', label: 'Năng lượng', color: 'bg-amber-500', max: 30},
];

export function StatBars({roosterId, upgrades, compact = false}: StatBarsProps) {
  const stats = getEffectiveRoosterStats(roosterId, upgrades);

  return (
    <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
      {STAT_META.map((item) => {
        const val = stats[item.key];
        const upg = upgrades[item.key];
        const pct = Math.min(100, (val / item.max) * 100);
        return (
          <div key={item.key} className="text-xs">
            <div className="flex items-center justify-between font-bold text-stone-700 mb-0.5">
              <span>{item.label}</span>
              <span className="tabular-nums text-stone-900">
                {val}
                {upg > 0 && <span className="text-emerald-700 ml-1">(+{upg * 2})</span>}
              </span>
            </div>
            <div className="h-2 bg-stone-200 rounded-full overflow-hidden border border-stone-300">
              <div
                className={`h-full ${item.color} transition-[width] duration-200`}
                style={{width: `${pct}%`}}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
