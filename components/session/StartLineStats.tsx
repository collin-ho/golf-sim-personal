// Start-Line Statistics Component
// Displays push/pull variance (conditional - only if data available)

interface StartLineStatsProps {
  meanAbsPushPull: number;
  stdDevPushPull: number;
  shotCount: number;
}

export function StartLineStats({
  meanAbsPushPull,
  stdDevPushPull,
  shotCount,
}: StartLineStatsProps) {
  return (
    <div className="bg-white rounded-lg shadow p-4 border border-gray-200">
      <div className="flex items-center gap-2 mb-3">
        <div className="text-xl">🎯</div>
        <h2 className="text-lg font-bold text-gray-900">
          Start-Line Control
        </h2>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="text-center p-3 bg-gradient-to-br from-indigo-50 to-indigo-100 rounded-lg border border-indigo-300">
          <div className="text-xs font-semibold text-indigo-700 mb-1">Mean Abs Push/Pull</div>
          <div className="text-2xl font-bold text-indigo-600 mb-0.5">
            {meanAbsPushPull.toFixed(1)}°
          </div>
          <div className="text-xs text-indigo-600">average deviation</div>
        </div>

        <div className="text-center p-3 bg-gradient-to-br from-indigo-50 to-indigo-100 rounded-lg border border-indigo-300">
          <div className="text-xs font-semibold text-indigo-700 mb-1">Std Dev</div>
          <div className="text-2xl font-bold text-indigo-600 mb-0.5">
            {stdDevPushPull.toFixed(1)}°
          </div>
          <div className="text-xs text-indigo-600">consistency</div>
        </div>
      </div>

      <div className="mt-3 text-xs text-gray-700 bg-indigo-50 p-2 rounded-lg">
        <p className="flex items-start gap-2">
          <span className="text-indigo-500 font-bold">•</span>
          <span>
            Start-line variance from <strong>{shotCount} shots</strong> with push/pull data. Lower values = better directional control.
          </span>
        </p>
      </div>
    </div>
  );
}
