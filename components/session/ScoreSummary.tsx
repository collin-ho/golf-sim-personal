// Score Summary Component
// Displays normalized score with tour difficulty warning (Appendix G)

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
    if (score >= 80) return "text-green-600";
    if (score >= 60) return "text-yellow-600";
    if (score >= 40) return "text-orange-600";
    return "text-red-600";
  };

  const totalShots = breakdown 
    ? breakdown.ring1 + breakdown.ring2 + breakdown.ring3 + breakdown.outside 
    : 0;

  return (
    <div className="bg-gradient-to-br from-white to-gray-50 rounded-lg shadow p-4 border border-gray-200">
      {/* Tour Difficulty Warning per Appendix G */}
      <div className="bg-gradient-to-r from-yellow-50 to-orange-50 border-l-2 border-yellow-500 p-3 mb-4 rounded-r-lg">
        <div className="flex">
          <div className="flex-shrink-0">
            <svg
              className="h-5 w-5 text-yellow-500"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                fillRule="evenodd"
                d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
                clipRule="evenodd"
              />
            </svg>
          </div>
          <div className="ml-3">
            <p className="text-xs text-yellow-800 font-medium">
              <strong>⚠️ Tour Pro difficulty.</strong> Scores {'<'}50 normal for non-tour. Handicap scoring coming soon.
            </p>
          </div>
        </div>
      </div>

      {/* Score Display */}
      <div className="text-center mb-4 bg-white p-4 rounded-lg border border-gray-200">
        <div className="text-5xl font-bold mb-1 tabular-nums">
          <span className={getScoreColor(normalizedScore)}>
            {normalizedScore.toFixed(1)}
          </span>
          <span className="text-gray-400 text-2xl">/100</span>
        </div>
        <div className="text-sm text-gray-600 font-medium">
          {totalPoints.toFixed(1)} total points
        </div>
      </div>

      {/* Ring Breakdown */}
      {breakdown && (
        <div className="bg-gray-50 p-3 rounded-lg border border-gray-200">
          <div className="text-xs font-semibold text-gray-700 mb-2 text-center">
            Shot Distribution ({totalShots} shots)
          </div>
          <div className="grid grid-cols-4 gap-2">
            <div className="text-center p-2 bg-gradient-to-br from-green-50 to-green-100 rounded-lg border border-green-400">
              <div className="text-2xl font-bold text-green-700">
                {breakdown.ring1}
              </div>
              <div className="text-xs font-semibold text-green-700">Ring 1 (5)</div>
            </div>
            <div className="text-center p-2 bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg border border-blue-400">
              <div className="text-2xl font-bold text-blue-700">
                {breakdown.ring2}
              </div>
              <div className="text-xs font-semibold text-blue-700">Ring 2 (3)</div>
            </div>
            <div className="text-center p-2 bg-gradient-to-br from-yellow-50 to-yellow-100 rounded-lg border border-yellow-400">
              <div className="text-2xl font-bold text-yellow-700">
                {breakdown.ring3}
              </div>
              <div className="text-xs font-semibold text-yellow-700">Ring 3 (2)</div>
            </div>
            <div className="text-center p-2 bg-gradient-to-br from-gray-100 to-gray-200 rounded-lg border border-gray-400">
              <div className="text-2xl font-bold text-gray-700">
                {breakdown.outside}
              </div>
              <div className="text-xs font-semibold text-gray-700">Outside (0)</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
