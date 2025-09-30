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
    <div className="bg-white rounded-lg shadow p-4 border border-gray-200">
      <div className="flex items-center gap-2 mb-3">
        <div className="text-xl">📊</div>
        <h2 className="text-lg font-bold text-gray-900">
          Proximity Statistics
        </h2>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        {/* Mean Radial */}
        <div className="text-center p-3 bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg border border-blue-300">
          <div className="text-xs font-semibold text-blue-700 mb-1">Mean Radial</div>
          <div className="text-2xl font-bold text-blue-600 mb-0.5">
            {formatYardsUnsigned(stats.radialError)}
          </div>
          <div className="text-xs text-blue-600">from target</div>
        </div>

        {/* Depth Bias */}
        <div className="text-center p-3 bg-gradient-to-br from-green-50 to-green-100 rounded-lg border border-green-300">
          <div className="text-xs font-semibold text-green-700 mb-1">Depth Bias</div>
          <div className="text-2xl font-bold text-green-600 mb-0.5">
            {formatYards(stats.depthBias)}
          </div>
          <div className="text-xs text-green-600 font-medium">
            {Math.abs(stats.depthBias) < 0.5 ? "neutral" : stats.depthBias > 0 ? "long" : "short"}
          </div>
        </div>

        {/* Lateral Bias */}
        <div className="text-center p-3 bg-gradient-to-br from-purple-50 to-purple-100 rounded-lg border border-purple-300">
          <div className="text-xs font-semibold text-purple-700 mb-1">Lateral Bias</div>
          <div className="text-2xl font-bold text-purple-600 mb-0.5">
            {formatYards(stats.lateralBias)}
          </div>
          <div className="text-xs text-purple-600 font-medium">
            {Math.abs(stats.lateralBias) < 0.5 ? "neutral" : stats.lateralBias > 0 ? "right" : "left"}
          </div>
        </div>

        {/* Precision (σ) */}
        <div className="text-center p-3 bg-gradient-to-br from-orange-50 to-orange-100 rounded-lg border border-orange-300">
          <div className="text-xs font-semibold text-orange-700 mb-1">Precision (σ)</div>
          <div className="text-2xl font-bold text-orange-600 mb-0.5">
            {formatYardsUnsigned(stats.precision)}
          </div>
          <div className="text-xs text-orange-600">consistency</div>
        </div>
      </div>

      <div className="mt-3 text-xs text-gray-700 bg-gray-50 p-2 rounded-lg space-y-1">
        <p className="flex items-start gap-2">
          <span className="text-blue-500 font-bold">•</span>
          <span><strong>Mean Radial:</strong> Average distance from target across {stats.shotCount} shots</span>
        </p>
        <p className="flex items-start gap-2">
          <span className="text-green-500 font-bold">•</span>
          <span><strong>Bias:</strong> Systematic tendencies (depth: +long/-short; lateral: +R/-L per Blueprint §3)</span>
        </p>
        <p className="flex items-start gap-2">
          <span className="text-orange-500 font-bold">•</span>
          <span><strong>Precision (σ):</strong> Shot grouping consistency — lower is tighter</span>
        </p>
      </div>
    </div>
  );
}
