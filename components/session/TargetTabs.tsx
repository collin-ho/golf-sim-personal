// Target Tabs Component
// Interactive filtering by target distance/club
// Refs: Blueprint §7.3 v1.2 Enhancements

"use client";

export interface TargetGroup {
  targetYd: number;
  club: string;
  startShot: number;
  endShot: number;
  shotCount: number;
}

interface TargetTabsProps {
  targets: TargetGroup[];
  selectedTarget: number | null; // null = "All"
  onSelectTarget: (targetYd: number | null) => void;
  totalShots: number;
}

export function TargetTabs({
  targets,
  selectedTarget,
  onSelectTarget,
  totalShots,
}: TargetTabsProps) {
  const isAllSelected = selectedTarget === null;

  return (
    <div className="bg-slate-800 rounded-lg border border-slate-700 p-3 mb-3">
      <h3 className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-2">Filter by Target</h3>

      <div className="flex flex-wrap gap-1.5">
        {/* "All Wedges" Tab */}
        <button
          onClick={() => onSelectTarget(null)}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
            isAllSelected
              ? "bg-blue-600 text-white"
              : "bg-slate-700 text-slate-300 hover:bg-slate-600"
          }`}
        >
          All ({totalShots})
        </button>

        {/* Per-Target Tabs */}
        {targets.map((target) => {
          const isSelected = selectedTarget === target.targetYd;
          return (
            <button
              key={target.targetYd}
              onClick={() => onSelectTarget(target.targetYd)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                isSelected
                  ? "bg-emerald-600 text-white"
                  : "bg-slate-700 text-slate-300 hover:bg-slate-600"
              }`}
            >
              {target.club} - {target.targetYd}yd ({target.shotCount})
            </button>
          );
        })}
      </div>
    </div>
  );
}
