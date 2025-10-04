'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Sidebar } from '@/components/Sidebar';

type DrillDefinition = {
  id: string;
  name: string;
  description: string;
  status: string;
  version: string;
  distances_yd?: number[];
  shots_per_distance?: number;
  upload_criteria?: {
    mapping_type: string;
    allow_partial?: boolean;
    total_shots?: number;
    shots_per_distance?: number;
    required_fields?: string[];
  };
};

export default function DrillBankPage() {
  const [drills, setDrills] = useState<DrillDefinition[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/drills')
      .then(res => res.ok ? res.json() : [])
      .then(data => {
        setDrills(data);
        setLoading(false);
      })
      .catch(error => {
        console.error("Failed to fetch drills:", error);
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <>
        <Sidebar />
        <div className="min-h-screen bg-neutral-950 flex items-center justify-center">
          <div className="text-center">
            <div className="text-neutral-400">Loading drills...</div>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <Sidebar />

      <div className="min-h-screen bg-neutral-950">
        {/* Top Action Bar */}
        <div className="bg-neutral-900 border-b border-neutral-800 sticky top-0 z-30">
          <div className="max-w-7xl mx-auto px-6 py-3">
            <div className="flex items-center justify-between">
              <h1 className="text-lg font-semibold text-white">
                Drill Bank
              </h1>

              <div className="flex gap-3">
                <Link
                  href="/"
                  className="px-4 py-2 bg-neutral-700 text-neutral-200 rounded-xl hover:bg-neutral-600 hover:scale-105 transition-all duration-200 font-medium text-sm"
                >
                  ← Back to Dashboard
                </Link>
                <Link
                  href="/upload"
                  className="px-4 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 hover:scale-105 transition-all duration-200 font-medium text-sm shadow-lg hover:shadow-blue-500/20"
                >
                  Upload Data
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-6 py-6">
          {/* Page Description */}
          <div className="mb-6">
            <p className="text-neutral-400">
              Browse all available practice drills. Click "Train" on any drill to start a practice session.
            </p>
          </div>

          {/* Drills Grid */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {drills.map(drill => {
              // Safe access with fallbacks for drills without structure (e.g., DRILL-000)
              const hasStructure = Array.isArray(drill.distances_yd) && drill.distances_yd.length > 0;
              const totalShots = hasStructure ? (drill.distances_yd?.length || 0) * (drill.shots_per_distance || 0) : null;
              const distancesText = hasStructure ? drill.distances_yd?.join(', ') + 'yd' : null;

              return (
                <div
                  key={drill.id}
                  className="bg-neutral-900 rounded-2xl border border-neutral-800 p-6 hover:scale-[1.02] hover:shadow-xl hover:border-blue-500/30 transition-all duration-200"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg text-white mb-2">
                        {drill.name}
                      </h3>
                      <div className="text-xs text-neutral-500 mb-2">
                        {drill.id} • v{drill.version}
                      </div>
                    </div>
                    <Link
                      href={`/upload?drillId=${drill.id}`}
                      className="px-3 py-1.5 bg-blue-600 text-white text-sm rounded-xl hover:bg-blue-700 hover:scale-105 shadow-lg hover:shadow-blue-500/20 transition-all duration-200 flex items-center gap-1.5"
                    >
                      Train
                    </Link>
                  </div>

                  <p className="text-sm text-neutral-300 mb-4">
                    {drill.description}
                  </p>

                  {hasStructure ? (
                    <div className="text-xs text-neutral-400 space-y-1">
                      <div>{totalShots} shots across {drill.distances_yd?.length} distances</div>
                      <div>{distancesText}</div>
                    </div>
                  ) : (
                    <div className="text-xs text-neutral-400">
                      Flexible practice - no predefined structure
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {drills.length === 0 && (
            <div className="text-center py-12">
              <p className="text-neutral-400">No drills available.</p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
