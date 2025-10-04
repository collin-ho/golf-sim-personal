"use client";

import { CLUB_GROUPS, type ClubCategory } from "@/lib/stats/club-groups";

interface RoundShot {
  id: string;
  hole: number;
  shotIndex: number;
  club: string;
  carryYd: number;
  totalYd: number;
  offlineYd: number;
  result?: string;
  ballSpeedMph?: number;
  totalSpinRpm?: number;
  pushPullDeg?: number;
  aoaDeg?: number;
  clubSpeedMph?: number;
}

interface RoundStats {
  shotCount: number;
  avgCarry: number;
  avgTotal: number;
  avgOffline: number;
  stdDevOffline: number;
  dispersionArea: number;
  avgSpin: number;
  avgBallSpeed: number;
  avgClubSpeed: number;
  avgAoa: number;
  // Approach-specific metrics (for irons/wedges)
  fairwayHits?: number;
  greenAccuracy?: number;
}

interface RoundProximityStatsProps {
  shots: RoundShot[];
  selectedCategory: ClubCategory | null;
}

// Calculate round-specific statistics
function calculateRoundStats(shots: RoundShot[]): RoundStats {
  if (shots.length === 0) {
    return {
      shotCount: 0,
      avgCarry: 0,
      avgTotal: 0,
      avgOffline: 0,
      stdDevOffline: 0,
      dispersionArea: 0,
      avgSpin: 0,
      avgBallSpeed: 0,
      avgClubSpeed: 0,
      avgAoa: 0,
    };
  }

  const carries = shots.map(s => s.carryYd).filter(n => n != null);
  const totals = shots.map(s => s.totalYd).filter(n => n != null);
  const offlines = shots.map(s => s.offlineYd).filter(n => n != null);
  const spins = shots.map(s => s.totalSpinRpm).filter(n => n != null);
  const ballSpeeds = shots.map(s => s.ballSpeedMph).filter(n => n != null);
  const clubSpeeds = shots.map(s => s.clubSpeedMph).filter(n => n != null);
  const aoas = shots.map(s => s.aoaDeg).filter(n => n != null);

  // Calculate means
  const avgCarry = carries.length > 0 ? carries.reduce((a, b) => a + b, 0) / carries.length : 0;
  const avgTotal = totals.length > 0 ? totals.reduce((a, b) => a + b, 0) / totals.length : 0;
  const avgOffline = offlines.length > 0 ? offlines.reduce((a, b) => a + b, 0) / offlines.length : 0;
  const avgSpin = spins.length > 0 ? spins.reduce((a, b) => a + b, 0) / spins.length : 0;
  const avgBallSpeed = ballSpeeds.length > 0 ? ballSpeeds.reduce((a, b) => a + b, 0) / ballSpeeds.length : 0;
  const avgClubSpeed = clubSpeeds.length > 0 ? clubSpeeds.reduce((a, b) => a + b, 0) / clubSpeeds.length : 0;
  const avgAoa = aoas.length > 0 ? aoas.reduce((a, b) => a + b, 0) / aoas.length : 0;

  // Calculate standard deviation for offline
  const stdDevOffline = offlines.length > 1
    ? Math.sqrt(offlines.reduce((sum, val) => sum + Math.pow(val - avgOffline, 2), 0) / (offlines.length - 1))
    : 0;

  // Calculate dispersion ellipse area (simplified as area of confidence ellipse)
  // Using 2σ as approximate 95% confidence interval
  const dispersionArea = Math.PI * (2 * stdDevOffline) * (2 * stdDevOffline);

  return {
    shotCount: shots.length,
    avgCarry,
    avgTotal,
    avgOffline,
    stdDevOffline,
    dispersionArea,
    avgSpin,
    avgBallSpeed,
    avgClubSpeed,
    avgAoa,
  };
}

export function RoundProximityStats({
  shots,
  selectedCategory,
}: RoundProximityStatsProps) {
  const stats = calculateRoundStats(shots);

  const categoryLabel = selectedCategory
    ? CLUB_GROUPS[selectedCategory].displayName
    : "All Clubs";

  return (
    <div className="bg-neutral-900 rounded-lg border border-neutral-800 p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-medium text-neutral-200">
          Performance Stats - {categoryLabel}
        </h3>
        <div className="text-xs text-neutral-600">
          {stats.shotCount} shot{stats.shotCount !== 1 ? 's' : ''}
        </div>
      </div>

      {stats.shotCount === 0 ? (
        <div className="text-center text-neutral-400 py-8">
          No shots available for selected category
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {/* Distance Stats */}
          <div className="p-3 bg-neutral-800/50 rounded-lg border border-neutral-700">
            <div className="text-xs text-neutral-400 uppercase tracking-wide">Carry Distance</div>
            <div className="text-lg font-bold text-white">
              {stats.avgCarry.toFixed(0)} yd
            </div>
            <div className="text-xs text-neutral-600">avg</div>
          </div>

          <div className="p-3 bg-neutral-800/50 rounded-lg border border-neutral-700">
            <div className="text-xs text-neutral-400 uppercase tracking-wide">Total Distance</div>
            <div className="text-lg font-bold text-white">
              {stats.avgTotal.toFixed(0)} yd
            </div>
            <div className="text-xs text-neutral-600">avg</div>
          </div>

          {/* Accuracy Stats */}
          <div className="p-3 bg-neutral-800/50 rounded-lg border border-neutral-700">
            <div className="text-xs text-neutral-400 uppercase tracking-wide">Offline Bias</div>
            <div className={`text-lg font-bold ${Math.abs(stats.avgOffline) > 5 ? 'text-red-400' : 'text-white'}`}>
              {stats.avgOffline > 0 ? '+' : ''}{stats.avgOffline.toFixed(1)} yd
            </div>
            <div className="text-xs text-neutral-600">avg</div>
          </div>

          <div className="p-3 bg-neutral-800/50 rounded-lg border border-neutral-700">
            <div className="text-xs text-neutral-400 uppercase tracking-wide">Dispersion</div>
            <div className="text-lg font-bold text-white">
              ±{stats.stdDevOffline.toFixed(1)} yd
            </div>
            <div className="text-xs text-neutral-600">σ</div>
          </div>

          {/* Ball Flight Stats */}
          {stats.avgBallSpeed > 0 && (
            <div className="p-3 bg-neutral-800/50 rounded-lg border border-neutral-700">
              <div className="text-xs text-neutral-400 uppercase tracking-wide">Ball Speed</div>
              <div className="text-lg font-bold text-white">
                {stats.avgBallSpeed.toFixed(0)} mph
              </div>
              <div className="text-xs text-neutral-600">avg</div>
            </div>
          )}

          {stats.avgClubSpeed > 0 && (
            <div className="p-3 bg-neutral-800/50 rounded-lg border border-neutral-700">
              <div className="text-xs text-neutral-400 uppercase tracking-wide">Club Speed</div>
              <div className="text-lg font-bold text-white">
                {stats.avgClubSpeed.toFixed(0)} mph
              </div>
              <div className="text-xs text-neutral-600">avg</div>
            </div>
          )}

          {stats.avgSpin > 0 && (
            <div className="p-3 bg-neutral-800/50 rounded-lg border border-neutral-700">
              <div className="text-xs text-neutral-400 uppercase tracking-wide">Spin Rate</div>
              <div className="text-lg font-bold text-white">
                {(stats.avgSpin / 1000).toFixed(0)}k rpm
              </div>
              <div className="text-xs text-neutral-600">avg</div>
            </div>
          )}

          {stats.avgAoa !== 0 && !isNaN(stats.avgAoa) && (
            <div className="p-3 bg-neutral-800/50 rounded-lg border border-neutral-700">
              <div className="text-xs text-neutral-400 uppercase tracking-wide">Angle of Attack</div>
              <div className="text-lg font-bold text-white">
                {stats.avgAoa > 0 ? '+' : ''}{stats.avgAoa.toFixed(1)}°
              </div>
              <div className="text-xs text-neutral-600">avg</div>
            </div>
          )}
        </div>
      )}

      {/* Additional context */}
      {stats.shotCount > 0 && (
        <div className="mt-4 pt-4 border-t border-neutral-800">
          <div className="text-xs text-neutral-400">
            <span className="font-medium text-neutral-300">Dispersion Area:</span> {stats.dispersionArea.toFixed(0)} yd²
            <span className="mx-2">•</span>
            <span className="font-medium text-neutral-300">Accuracy:</span> {stats.stdDevOffline < 10 ? 'Excellent' : stats.stdDevOffline < 20 ? 'Good' : 'Needs Work'}
          </div>
        </div>
      )}
    </div>
  );
}
