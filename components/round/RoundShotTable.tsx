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

interface RoundShotTableProps {
  shots: RoundShot[];
  selectedCategory: ClubCategory | null;
}

export function RoundShotTable({
  shots,
  selectedCategory,
}: RoundShotTableProps) {
  if (shots.length === 0) {
    return (
      <div className="bg-slate-800 rounded-lg border border-slate-700 p-4">
        <h3 className="text-sm font-medium text-slate-200 mb-4">
          Shot Details
        </h3>
        <div className="text-center text-slate-400 py-8">
          No shots available for selected category
        </div>
      </div>
    );
  }

  const categoryLabel = selectedCategory
    ? CLUB_GROUPS[selectedCategory].displayName
    : "All Clubs";

  return (
    <div className="bg-slate-800 rounded-lg border border-slate-700 p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-medium text-slate-200">
          Shot Details - {categoryLabel}
        </h3>
        <div className="text-xs text-slate-500">
          {shots.length} shot{shots.length !== 1 ? 's' : ''}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-700">
          <thead className="bg-slate-700/50">
            <tr>
              <th className="px-3 py-2 text-left text-xs font-medium text-slate-300 uppercase tracking-wider">
                Hole
              </th>
              <th className="px-3 py-2 text-left text-xs font-medium text-slate-300 uppercase tracking-wider">
                Shot
              </th>
              <th className="px-3 py-2 text-left text-xs font-medium text-slate-300 uppercase tracking-wider">
                Club
              </th>
              <th className="px-3 py-2 text-left text-xs font-medium text-slate-300 uppercase tracking-wider">
                Carry
              </th>
              <th className="px-3 py-2 text-left text-xs font-medium text-slate-300 uppercase tracking-wider">
                Total
              </th>
              <th className="px-3 py-2 text-left text-xs font-medium text-slate-300 uppercase tracking-wider">
                Offline
              </th>
              <th className="px-3 py-2 text-left text-xs font-medium text-slate-300 uppercase tracking-wider">
                Ball Speed
              </th>
              <th className="px-3 py-2 text-left text-xs font-medium text-slate-300 uppercase tracking-wider">
                Spin
              </th>
              <th className="px-3 py-2 text-left text-xs font-medium text-slate-300 uppercase tracking-wider">
                Result
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700">
            {shots.map((shot) => (
              <tr key={`${shot.hole}-${shot.shotIndex}`} className="hover:bg-slate-700/30">
                <td className="px-3 py-2 text-sm font-medium text-slate-100">
                  {shot.hole}
                </td>
                <td className="px-3 py-2 text-sm text-slate-300">
                  {shot.shotIndex}
                </td>
                <td className="px-3 py-2 text-sm font-medium text-slate-100">
                  {shot.club}
                </td>
                <td className="px-3 py-2 text-sm text-slate-300">
                  {shot.carryYd?.toFixed(0) || '—'} yd
                </td>
                <td className="px-3 py-2 text-sm text-slate-300">
                  {shot.totalYd?.toFixed(0) || '—'} yd
                </td>
                <td className={`px-3 py-2 text-sm font-medium ${
                  Math.abs(shot.offlineYd) > 15
                    ? 'text-red-400'
                    : Math.abs(shot.offlineYd) > 5
                    ? 'text-amber-400'
                    : 'text-slate-100'
                }`}>
                  {shot.offlineYd > 0 ? '+' : ''}{shot.offlineYd?.toFixed(1) || '—'} yd
                </td>
                <td className="px-3 py-2 text-sm text-slate-300">
                  {shot.ballSpeedMph?.toFixed(0) || '—'} mph
                </td>
                <td className="px-3 py-2 text-sm text-slate-300">
                  {shot.totalSpinRpm ? `${(shot.totalSpinRpm / 1000).toFixed(0)}k` : '—'} rpm
                </td>
                <td className="px-3 py-2 text-sm text-slate-300">
                  {shot.result || '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Table legend */}
      <div className="mt-4 pt-4 border-t border-slate-700">
        <div className="flex flex-wrap gap-4 text-xs text-slate-400">
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-red-100 border border-red-300 rounded"></div>
            <span>Offline &gt; 15yd</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-yellow-100 border border-yellow-300 rounded"></div>
            <span>Offline 5-15yd</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-slate-700 border border-slate-600 rounded"></div>
            <span>Offline &lt; 5yd</span>
          </div>
        </div>
      </div>
    </div>
  );
}
