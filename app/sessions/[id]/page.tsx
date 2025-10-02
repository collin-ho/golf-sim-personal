// Session Detail Page
// Refs: Blueprint §7.3 (Session Detail MVP + v1.2 Interactive Filtering)

"use client";

import { useEffect, useState } from "react";
import { notFound, useParams } from "next/navigation";
import Link from "next/link";
import { Sidebar } from "@/components/Sidebar";
import { SessionHeader } from "@/components/session/SessionHeader";
import { ScoreSummary } from "@/components/session/ScoreSummary";
import { ProximityStatsTable } from "@/components/session/ProximityStatsTable";
import { StartLineStats } from "@/components/session/StartLineStats";
import { DispersionChart } from "@/components/session/DispersionChart";
import { TargetTabs, type TargetGroup } from "@/components/session/TargetTabs";
import {
  calculateProximityStats,
  calculateStartLineVariance,
} from "@/lib/stats/proximity";

export default function SessionDetailPage() {
  const params = useParams();
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [selectedTarget, setSelectedTarget] = useState<number | null>(null);

  useEffect(() => {
    async function fetchSession() {
      const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
      const res = await fetch(`${baseUrl}/api/sessions/${params.id}`, {
        cache: "no-store",
      });

      if (res.ok) {
        const data = await res.json();
        setSession(data);
      }
      setLoading(false);
    }

    fetchSession();
  }, [params.id]);

  if (loading) {
    return (
      <>
        <Sidebar />
        <div className="min-h-screen bg-slate-900 pl-16 flex items-center justify-center">
          <div className="text-slate-400">Loading session...</div>
        </div>
      </>
    );
  }

  if (!session) {
    notFound();
  }

  // Build target groups with club detection per Blueprint DRILL-003 (80/100/115 yd)
  // Sort targets by distance to ensure consistent LW → SW → GW order
  const sortedTargets = [...session.targets].sort((a: any, b: any) => a.targetYd - b.targetYd);
  
  const targetGroups: TargetGroup[] = sortedTargets.map((t: any) => {
    const targetShots = session.shots.filter(
      (s: any) => s.shotNumber >= t.startShot && s.shotNumber <= t.endShot
    );
    const club = targetShots[0]?.club || "Unknown";
    return {
      targetYd: t.targetYd,
      club,
      startShot: t.startShot,
      endShot: t.endShot,
      shotCount: targetShots.length,
    };
  });

  // Filter shots based on selected target
  const filteredShots = selectedTarget === null
    ? session.shots
    : session.shots.filter((s: any) => {
        const target = targetGroups.find(
          (tg) => tg.targetYd === selectedTarget
        );
        return target && s.shotNumber >= target.startShot && s.shotNumber <= target.endShot;
      });

  // Extract unique clubs for header display
  const uniqueClubs = [...new Set(session.shots.map((s: any) => s.club))].filter(Boolean);
  const club = uniqueClubs.length === 1
    ? String(uniqueClubs[0])
    : uniqueClubs.join(", ");

  // Map filtered shots to proximity calculation format
  // CRITICAL: When filtering, renumber shots from 1 for proximity calc to work
  const shotsForStats = filteredShots.map((s: any, idx: number) => ({
    carryYd: s.carryYd,
    offlineYd: s.offlineYd,
    pushPullDeg: s.pushPullDeg,
    totalSpinRpm: s.totalSpinRpm,
    originalShotNumber: s.shotNumber,
    renumberedIndex: idx + 1, // For proximity calc
  }));

  // Renumber targets to match filtered shot indices (1-based)
  const targetsForStats = selectedTarget === null
    ? session.targets.map((t: any) => ({
        targetYd: t.targetYd,
        startShot: t.startShot,
        endShot: t.endShot,
      }))
    : [{
        targetYd: selectedTarget,
        startShot: 1, // Renumber from 1
        endShot: filteredShots.length, // To total filtered count
      }];

  // Calculate proximity statistics for filtered shots
  // Use renumbered indices for proper target matching
  const { stats, shotsWithErrors: rawShotsWithErrors } = calculateProximityStats(
    shotsForStats,
    targetsForStats
  );

  // Map back original shot numbers for display
  const shotsWithErrors = rawShotsWithErrors.map((shot, idx) => ({
    ...shot,
    shotNumber: filteredShots[idx]?.shotNumber || shot.shotNumber,
  }));

  // Calculate start-line variance (if data available)
  const startLineStats = calculateStartLineVariance(shotsForStats);

  // Build target label for chart
  const targetLabel = selectedTarget === null
    ? "All Wedges"
    : targetGroups.find((tg) => tg.targetYd === selectedTarget)
      ? `${targetGroups.find((tg) => tg.targetYd === selectedTarget)!.club} - ${selectedTarget} yd`
      : "Unknown";

  // Extract score data and calculate ring breakdown from per_shot scores
  const score = session.scores[0];
  let breakdown: { ring1: number; ring2: number; ring3: number; outside: number } | undefined;
  if (score?.breakdownJson) {
    const bd = score.breakdownJson as any;
    // Count shots by ring points (5pts=ring1, 3pts=ring2, 2pts=ring3, 0pts=outside)
    const perShot = bd.per_shot || [];
    breakdown = {
      ring1: perShot.filter((s: any) => s.ring_points === 5).length,
      ring2: perShot.filter((s: any) => s.ring_points === 3).length,
      ring3: perShot.filter((s: any) => s.ring_points === 2).length,
      outside: perShot.filter((s: any) => s.ring_points === 0).length,
    };
  }

  return (
    <>
      <Sidebar />
      <div className="min-h-screen bg-slate-900 pl-16">
        <div className="max-w-7xl mx-auto px-6 py-6">
        {/* Session Metadata */}
        <SessionHeader
          date={new Date(session.date)}
          drillName={session.drill?.name}
          club={club}
          shotCount={session.shots.length}
          notes={session.notes}
          backToDashboard={true}
        />

        {/* Target Filter Tabs */}
        <TargetTabs
          targets={targetGroups}
          selectedTarget={selectedTarget}
          onSelectTarget={setSelectedTarget}
          totalShots={session.shots.length}
        />

        {/* 2-Column Layout: Chart + Stats */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 mb-3">
          {/* Left: Dispersion Chart */}
          <DispersionChart shots={shotsWithErrors} targetLabel={targetLabel} />

          {/* Right: Stats Stack */}
          <div className="space-y-3">
            <ProximityStatsTable stats={stats} />
            {startLineStats && (
              <StartLineStats
                meanAbsPushPull={startLineStats.meanAbsPushPull}
                stdDevPushPull={startLineStats.stdDevPushPull}
                shotCount={startLineStats.shotCount}
              />
            )}
          </div>
        </div>

          {/* Score Summary - Full Width at Bottom */}
          {score && (
            <ScoreSummary
              normalizedScore={score.normalizedScore}
              totalPoints={score.totalPoints}
              breakdown={breakdown}
            />
          )}
        </div>
      </div>
    </>
  );
}
