// Round Detail Page with Shot Analytics
// Refs: Blueprint §13 M3, Appendix E

"use client";

import { useEffect, useState } from "react";
import { notFound, useParams } from "next/navigation";
import Link from "next/link";
import { format } from "date-fns";
import { Sidebar } from "@/components/Sidebar";
import { RoundClubTabs } from "@/components/round/RoundClubTabs";
import { RoundDispersionChart } from "@/components/round/RoundDispersionChart";
import { RoundProximityStats } from "@/components/round/RoundProximityStats";
import { RoundShotTable } from "@/components/round/RoundShotTable";
import { getActiveClubGroups, type ClubCategory } from "@/lib/stats/club-groups";

export default function RoundDetailPage() {
  const params = useParams();
  const [round, setRound] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<ClubCategory | null>(null);

  useEffect(() => {
    async function fetchRound() {
      const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
      try {
        const res = await fetch(`${baseUrl}/api/rounds/${params.id}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          setRound(data);
        }
      } catch (error) {
        console.error("Failed to fetch round:", error);
      } finally {
        setLoading(false);
      }
    }

    fetchRound();
  }, [params.id]);

  if (loading) {
    return (
      <>
        <Sidebar />
        <div className="min-h-screen bg-slate-900 pl-16 flex items-center justify-center">
          <div className="text-slate-400">Loading round...</div>
        </div>
      </>
    );
  }

  if (!round) {
    notFound();
  }

  const roundDate = format(new Date(round.date), "MMMM d, yyyy");

  // Get club groups and prepare filtered shots
  const clubGroups = getActiveClubGroups(round.shots);
  const filteredShots = selectedCategory === null
    ? round.shots
    : round.shots.filter((shot: any) => {
        const category = clubGroups.find(group =>
          group.category === selectedCategory
        );
        return category?.shots.some(s => s.id === shot.id) || false;
      });

  return (
    <>
      <Sidebar />
      <div className="min-h-screen bg-slate-900 pl-16">
        <div className="max-w-7xl mx-auto px-6 py-6">
          {/* Round Header */}
          <div className="bg-slate-800 rounded-lg border border-slate-700 p-6 mb-6">
            <div className="flex justify-between items-start mb-4">
              <div>
                <h1 className="text-2xl font-bold text-slate-100 mb-2">
                  {round.course || "Unknown Course"}
                </h1>
                <p className="text-slate-300 text-sm">{roundDate}</p>
                {round.tees && (
                  <p className="text-sm text-slate-400 mt-1">Tees: {round.tees}</p>
              )}
            </div>
            <Link
              href="/"
              className="px-3 py-1.5 bg-slate-700 text-slate-200 rounded-lg hover:bg-slate-600 transition-colors text-sm"
            >
              ← Dashboard
            </Link>
          </div>

          {/* Round Stats Summary */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
            <div className="p-4 bg-slate-700/50 rounded-lg border border-slate-600">
              <div className="text-xs text-slate-400 uppercase tracking-wide">Score</div>
              <div className="text-2xl font-bold text-slate-100">
                {round.stats.totalScore ? round.stats.totalScore.toFixed(1) : "—"}
              </div>
              <div className="text-xs text-slate-500">
                Par {round.stats.totalPar}
              </div>
            </div>

            <div className="p-4 bg-slate-700/50 rounded-lg border border-slate-600">
              <div className="text-xs text-slate-400 uppercase tracking-wide">FIR</div>
              <div className="text-2xl font-bold text-slate-100">
                {round.stats.fairwayPercentage
                  ? `${round.stats.fairwayPercentage.toFixed(0)}%`
                  : "—"}
              </div>
              <div className="text-xs text-slate-500">
                {round.stats.fairwaysHit}/14
              </div>
            </div>

            <div className="p-4 bg-slate-700/50 rounded-lg border border-slate-600">
              <div className="text-xs text-slate-400 uppercase tracking-wide">GIR</div>
              <div className="text-2xl font-bold text-slate-100">
                {round.stats.girPercentage
                  ? `${round.stats.girPercentage.toFixed(0)}%`
                  : "—"}
              </div>
              <div className="text-xs text-slate-500">
                {round.stats.greensHit}/18
              </div>
            </div>

            <div className="p-4 bg-slate-700/50 rounded-lg border border-slate-600">
              <div className="text-xs text-slate-400 uppercase tracking-wide">Putts</div>
              <div className="text-2xl font-bold text-slate-100">
                {round.stats.totalPutts || "—"}
              </div>
              <div className="text-xs text-slate-500">
                {round.stats.puttsPerHole
                  ? `${round.stats.puttsPerHole.toFixed(1)}/hole`
                  : ""}
              </div>
            </div>
          </div>
        </div>

        {/* Hole-by-Hole Scorecard */}
        <div className="bg-slate-800 rounded-lg border border-slate-700 p-6 mb-6">
          <h2 className="text-lg font-semibold text-slate-100 mb-4">
            Hole-by-Hole Scorecard
          </h2>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-700">
              <thead className="bg-slate-700/50">
                <tr>
                  <th className="px-3 py-2 text-left text-xs font-medium text-slate-300 uppercase tracking-wider">Hole</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-slate-300 uppercase tracking-wider">Par</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-slate-300 uppercase tracking-wider">Score</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-slate-300 uppercase tracking-wider">Putts</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-slate-300 uppercase tracking-wider">FIR</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-slate-300 uppercase tracking-wider">GIR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700">
                {round.holes.map((hole: any) => (
                  <tr key={hole.hole} className="hover:bg-slate-700/30">
                    <td className="px-3 py-2 text-sm font-medium text-slate-100">
                      {hole.hole}
                    </td>
                    <td className="px-3 py-2 text-sm text-slate-300">
                      {hole.par || "—"}
                    </td>
                    <td className="px-3 py-2 text-sm font-semibold text-slate-100">
                      {hole.score ? hole.score.toFixed(1) : "—"}
                    </td>
                    <td className="px-3 py-2 text-sm text-slate-300">
                      {hole.putts || "—"}
                    </td>
                    <td className="px-3 py-2 text-sm text-slate-300">
                      {hole.fir === true ? "✓" : hole.fir === false ? "✗" : "—"}
                    </td>
                    <td className="px-3 py-2 text-sm text-slate-300">
                      {hole.gir === true ? "✓" : hole.gir === false ? "✗" : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Shot Analytics Section */}
        <div className="space-y-6">
          {/* Club Filter Tabs */}
          <RoundClubTabs
            clubGroups={clubGroups.map(group => ({
              category: group.category,
              count: group.count,
              displayName: group.group.displayName,
              color: group.group.color,
            }))}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            totalShots={round.shots.length}
          />

          {/* Charts and Stats Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left: Dispersion Chart */}
            <RoundDispersionChart
              shots={filteredShots}
              selectedCategory={selectedCategory}
            />

            {/* Right: Performance Stats */}
            <RoundProximityStats
              shots={filteredShots}
              selectedCategory={selectedCategory}
            />
          </div>

            {/* Shot Details Table */}
            <RoundShotTable
              shots={filteredShots}
              selectedCategory={selectedCategory}
            />
          </div>
        </div>
      </div>
    </>
  );
}
