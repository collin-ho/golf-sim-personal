// Score Summary Component
// Displays normalized score with tour difficulty warning (Appendix G)

import { AlertTriangle } from "lucide-react";

interface ScoreSummaryProps {
  normalizedScore: number;
  totalPoints: number;
  breakdown?: {
    ring1: number;
    ring2: number;
    ring3: number;
    outside: number;
  };
}

export function ScoreSummary({
  normalizedScore,
  totalPoints,
  breakdown,
}: ScoreSummaryProps) {
  // Score color coding
  const getScoreColor = (score: number) => {
    if (score >= 80) return "text-emerald-400";
    if (score >= 60) return "text-yellow-400";
    if (score >= 40) return "text-orange-400";
    return "text-red-400";
  };

  const totalShots = breakdown 
    ? breakdown.ring1 + breakdown.ring2 + breakdown.ring3 + breakdown.outside 
    : 0;

  return (
    <div className="bg-neutral-900 rounded-lg border border-neutral-800 p-4">
      {/* Tour Difficulty Warning per Appendix G */}
      <div className="bg-amber-900/20 border-l-2 border-amber-500 p-3 mb-4 rounded-r-lg">
        <div className="flex gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-500 flex-shrink-0" />
          <p className="text-xs text-amber-200">
            <strong>Tour Pro difficulty.</strong> Scores &lt;50 normal for non-tour. Handicap scoring coming soon.
          </p>
        </div>
      </div>

      {/* Score Display */}
      <div className="text-center mb-4 bg-neutral-800/50 p-4 rounded-lg">
        <div className="text-5xl font-bold mb-1 tabular-nums">
          <span className={getScoreColor(normalizedScore)}>
            {normalizedScore.toFixed(1)}
          </span>
          <span className="text-neutral-600 text-2xl">/100</span>
        </div>
        <div className="text-sm text-neutral-400 font-medium">
          {totalPoints.toFixed(1)} total points
        </div>
      </div>

      {/* Ring Breakdown */}
      {breakdown && (
        <div className="bg-neutral-800/30 p-3 rounded-lg">
          <div className="text-xs font-medium text-neutral-400 mb-2 text-center">
            Shot Distribution ({totalShots} shots)
          </div>
          <div className="grid grid-cols-4 gap-2">
            <div className="text-center p-2 bg-emerald-900/20 rounded-lg border border-emerald-700">
              <div className="text-2xl font-bold text-emerald-400">
                {breakdown.ring1}
              </div>
              <div className="text-xs text-emerald-300">Ring 1 (5)</div>
            </div>
            <div className="text-center p-2 bg-blue-900/20 rounded-lg border border-blue-700">
              <div className="text-2xl font-bold text-blue-400">
                {breakdown.ring2}
              </div>
              <div className="text-xs text-blue-300">Ring 2 (3)</div>
            </div>
            <div className="text-center p-2 bg-amber-900/20 rounded-lg border border-amber-700">
              <div className="text-2xl font-bold text-amber-400">
                {breakdown.ring3}
              </div>
              <div className="text-xs text-amber-300">Ring 3 (2)</div>
            </div>
            <div className="text-center p-2 bg-neutral-800 rounded-lg border border-neutral-700">
              <div className="text-2xl font-bold text-neutral-400">
                {breakdown.outside}
              </div>
              <div className="text-xs text-neutral-400">Outside (0)</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
