// Proximity Statistics Table
// Displays radial error, depth/lateral bias, precision (σ)

import type { ProximityStats } from "@/lib/stats/proximity";

interface ProximityStatsTableProps {
  stats: ProximityStats;
}

export function ProximityStatsTable({ stats }: ProximityStatsTableProps) {
  const formatYards = (val: number) => {
    const absVal = Math.abs(val);
    return `${val >= 0 ? "+" : ""}${val.toFixed(1)} yd`;
  };

  const formatYardsUnsigned = (val: number) => `${val.toFixed(1)} yd`;

  return (
    <div className="bg-neutral-900 rounded-lg border border-neutral-800 p-4">
      <h2 className="text-sm font-medium text-neutral-200 mb-3">
        Proximity Statistics
      </h2>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        {/* Mean Radial */}
        <div className="text-center p-3 bg-blue-900/20 rounded-lg border border-blue-700">
          <div className="text-xs text-blue-300 mb-1">Mean Radial</div>
          <div className="text-2xl font-bold text-blue-400 mb-0.5">
            {formatYardsUnsigned(stats.radialError)}
          </div>
          <div className="text-xs text-blue-400">from target</div>
        </div>

        {/* Depth Bias */}
        <div className="text-center p-3 bg-emerald-900/20 rounded-lg border border-emerald-700">
          <div className="text-xs text-emerald-300 mb-1">Depth Bias</div>
          <div className="text-2xl font-bold text-emerald-400 mb-0.5">
            {formatYards(stats.depthBias)}
          </div>
          <div className="text-xs text-emerald-300 font-medium">
            {Math.abs(stats.depthBias) < 0.5 ? "neutral" : stats.depthBias > 0 ? "long" : "short"}
          </div>
        </div>

        {/* Lateral Bias */}
        <div className="text-center p-3 bg-violet-900/20 rounded-lg border border-violet-700">
          <div className="text-xs text-violet-300 mb-1">Lateral Bias</div>
          <div className="text-2xl font-bold text-violet-400 mb-0.5">
            {formatYards(stats.lateralBias)}
          </div>
          <div className="text-xs text-violet-300 font-medium">
            {Math.abs(stats.lateralBias) < 0.5 ? "neutral" : stats.lateralBias > 0 ? "right" : "left"}
          </div>
        </div>

        {/* Precision (σ) */}
        <div className="text-center p-3 bg-orange-900/20 rounded-lg border border-orange-700">
          <div className="text-xs text-orange-300 mb-1">Precision (σ)</div>
          <div className="text-2xl font-bold text-orange-400 mb-0.5">
            {formatYardsUnsigned(stats.precision)}
          </div>
          <div className="text-xs text-orange-300">consistency</div>
        </div>
      </div>

      <div className="mt-3 text-xs text-neutral-400 bg-neutral-800/50 p-2 rounded-lg space-y-1">
        <p><strong className="text-neutral-300">Mean Radial:</strong> Average distance from target across {stats.shotCount} shots</p>
        <p><strong className="text-neutral-300">Bias:</strong> Systematic tendencies (depth: +long/-short; lateral: +R/-L per Blueprint §3)</p>
        <p><strong className="text-neutral-300">Precision (σ):</strong> Shot grouping consistency — lower is tighter</p>
      </div>
    </div>
  );
}
