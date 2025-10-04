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
    <div className="bg-neutral-900 rounded-lg border border-neutral-800 p-4">
      <h2 className="text-sm font-medium text-neutral-200 mb-3">
        Start-Line Control
      </h2>

      <div className="grid grid-cols-2 gap-2">
        <div className="text-center p-3 bg-indigo-900/20 rounded-lg border border-indigo-700">
          <div className="text-xs text-indigo-300 mb-1">Mean Abs Push/Pull</div>
          <div className="text-2xl font-bold text-indigo-400 mb-0.5">
            {meanAbsPushPull.toFixed(1)}°
          </div>
          <div className="text-xs text-indigo-300">average deviation</div>
        </div>

        <div className="text-center p-3 bg-indigo-900/20 rounded-lg border border-indigo-700">
          <div className="text-xs text-indigo-300 mb-1">Std Dev</div>
          <div className="text-2xl font-bold text-indigo-400 mb-0.5">
            {stdDevPushPull.toFixed(1)}°
          </div>
          <div className="text-xs text-indigo-300">consistency</div>
        </div>
      </div>

      <div className="mt-3 text-xs text-neutral-400 bg-indigo-900/10 p-2 rounded-lg">
        <p>
          Start-line variance from <strong className="text-neutral-300">{shotCount} shots</strong> with push/pull data. Lower values = better directional control.
        </p>
      </div>
    </div>
  );
}
