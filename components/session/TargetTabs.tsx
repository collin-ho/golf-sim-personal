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
    <div className="bg-white rounded-lg shadow p-3 mb-3 border border-gray-200">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-lg">🎯</span>
        <h3 className="text-sm font-bold text-gray-900">Filter by Target</h3>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {/* "All Wedges" Tab */}
        <button
          onClick={() => onSelectTarget(null)}
          className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
            isAllSelected
              ? "bg-blue-600 text-white shadow"
              : "bg-gray-100 text-gray-700 hover:bg-gray-200"
          }`}
        >
          All Wedges ({totalShots})
        </button>

        {/* Per-Target Tabs */}
        {targets.map((target) => {
          const isSelected = selectedTarget === target.targetYd;
          return (
            <button
              key={target.targetYd}
              onClick={() => onSelectTarget(target.targetYd)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                isSelected
                  ? "bg-green-600 text-white shadow"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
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
