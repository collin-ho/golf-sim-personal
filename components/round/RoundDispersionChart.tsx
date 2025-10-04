"use client";

import {
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  ReferenceArea,
} from "recharts";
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
}

interface RoundDispersionChartProps {
  shots: RoundShot[];
  selectedCategory: ClubCategory | null;
}

export function RoundDispersionChart({
  shots,
  selectedCategory,
}: RoundDispersionChartProps) {
  // Transform shots for scatter plot
  // Use total distance as X, offline as Y (traditional golf dispersion view)
  const chartData = shots.map((shot) => ({
    x: shot.totalYd || shot.carryYd, // Total distance (fallback to carry)
    y: shot.offlineYd,
    hole: shot.hole,
    shot: shot.shotIndex,
    club: shot.club,
    result: shot.result,
    carryYd: shot.carryYd,
    totalYd: shot.totalYd,
    spinRpm: shot.totalSpinRpm,
    ballSpeed: shot.ballSpeedMph,
  }));

  // Calculate chart bounds for better visualization
  const distances = chartData.map(d => d.x).filter(d => d != null);
  const maxDistance = distances.length > 0 ? Math.max(...distances) : 300;
  const minDistance = distances.length > 0 ? Math.min(...distances) : 0;

  // Set reasonable chart bounds
  const chartMaxDistance = Math.ceil(maxDistance / 50) * 50 + 50; // Round up to next 50yd
  const chartMaxOffline = 50; // +/- 50 yards lateral

  // Custom tooltip
  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-neutral-900 p-3 border border-blue-500 rounded-lg shadow-lg">
          <p className="font-medium text-sm text-white">{`Hole ${data.hole}, Shot ${data.shot}`}</p>
          <p className="text-xs text-neutral-300">{`Club: ${data.club}`}</p>
          <p className="text-xs text-neutral-300">{`Total: ${data.totalYd?.toFixed(0) || '—'} yd`}</p>
          <p className="text-xs text-neutral-300">{`Carry: ${data.carryYd?.toFixed(0) || '—'} yd`}</p>
          <p className="text-xs text-neutral-300">{`Offline: ${data.y?.toFixed(1) || '—'} yd`}</p>
          {data.spinRpm && (
            <p className="text-xs text-neutral-300">{`Spin: ${data.spinRpm?.toFixed(0) || '—'} rpm`}</p>
          )}
          {data.result && (
            <p className="text-xs text-neutral-300">{`Result: ${data.result}`}</p>
          )}
        </div>
      );
    }
    return null;
  };

  // Get color for club category
  const getClubColor = (club: string) => {
    const category = Object.values(CLUB_GROUPS).find(group =>
      group.clubs.some(c => c.toLowerCase() === club.toLowerCase())
    );
    return category?.color || CLUB_GROUPS.unknown.color;
  };

  const categoryLabel = selectedCategory
    ? CLUB_GROUPS[selectedCategory].displayName
    : "All Clubs";

  return (
    <div className="bg-neutral-900 rounded-lg border border-neutral-800 p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-medium text-neutral-200">
          Shot Dispersion - {categoryLabel}
        </h3>
        <div className="text-xs text-neutral-600">
          {shots.length} shot{shots.length !== 1 ? 's' : ''}
        </div>
      </div>

      <div className="h-80">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart
            data={chartData}
            margin={{ top: 20, right: 20, bottom: 20, left: 20 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#475569" opacity={0.3} />

            {/* Reference lines at center */}
            <ReferenceLine y={0} stroke="#94a3b8" strokeWidth={1} />
            <ReferenceLine x={100} stroke="#94a3b8" strokeWidth={1} strokeDasharray="5 5" opacity={0.5} />
            <ReferenceLine x={150} stroke="#94a3b8" strokeWidth={1} strokeDasharray="5 5" opacity={0.5} />
            <ReferenceLine x={200} stroke="#94a3b8" strokeWidth={1} strokeDasharray="5 5" opacity={0.5} />

            {/* Fairway reference area (approx -15 to +15 yards) */}
            <ReferenceArea
              x1={0}
              x2={chartMaxDistance}
              y1={-15}
              y2={15}
              fill="#10b981"
              fillOpacity={0.1}
              stroke="#10b981"
              strokeWidth={1}
              strokeDasharray="2 2"
            />

            <XAxis
              type="number"
              dataKey="x"
              domain={[0, chartMaxDistance]}
              tickFormatter={(value) => `${value}yd`}
              tick={{ fill: '#94a3b8', fontSize: 11 }}
              label={{ value: 'Total Distance (yd)', position: 'insideBottom', offset: -10, style: { fill: '#cbd5e1' } }}
            />

            <YAxis
              type="number"
              dataKey="y"
              domain={[-chartMaxOffline, chartMaxOffline]}
              tickFormatter={(value) => `${value > 0 ? '+' : ''}${value}yd`}
              tick={{ fill: '#94a3b8', fontSize: 11 }}
              label={{ value: 'Offline (yd)', angle: -90, position: 'insideLeft', style: { fill: '#cbd5e1' } }}
            />

            <Tooltip content={<CustomTooltip />} />

            <Scatter
              dataKey="y"
              fill="#3b82f6"
              shape={(props: any) => {
                const { cx, cy, payload } = props;
                const color = getClubColor(payload.club);
                return (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={4}
                    fill={color}
                    stroke="#1e293b"
                    strokeWidth={1}
                  />
                );
              }}
            />
          </ScatterChart>
        </ResponsiveContainer>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-4 mt-4 text-xs">
        {Object.values(CLUB_GROUPS)
          .filter(group => group.category !== 'unknown')
          .map(group => (
            <div key={group.category} className="flex items-center gap-1">
              <div
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: group.color }}
              ></div>
              <span className="text-neutral-300">{group.displayName}</span>
            </div>
          ))}
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 border-2 border-green-500 bg-green-100 rounded"></div>
          <span className="text-neutral-300">Fairway (±15yd)</span>
        </div>
      </div>
    </div>
  );
}
