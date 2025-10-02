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
        <div className="bg-white p-3 border border-gray-300 rounded-lg shadow-lg">
          <p className="font-medium text-sm">{`Hole ${data.hole}, Shot ${data.shot}`}</p>
          <p className="text-xs text-gray-600">{`Club: ${data.club}`}</p>
          <p className="text-xs text-gray-600">{`Total: ${data.totalYd?.toFixed(0) || '—'} yd`}</p>
          <p className="text-xs text-gray-600">{`Carry: ${data.carryYd?.toFixed(0) || '—'} yd`}</p>
          <p className="text-xs text-gray-600">{`Offline: ${data.y?.toFixed(1) || '—'} yd`}</p>
          {data.spinRpm && (
            <p className="text-xs text-gray-600">{`Spin: ${data.spinRpm?.toFixed(0) || '—'} rpm`}</p>
          )}
          {data.result && (
            <p className="text-xs text-gray-600">{`Result: ${data.result}`}</p>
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
    <div className="bg-white rounded-lg shadow p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-900">
          Shot Dispersion - {categoryLabel}
        </h3>
        <div className="text-xs text-gray-500">
          {shots.length} shot{shots.length !== 1 ? 's' : ''}
        </div>
      </div>

      <div className="h-80">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart
            data={chartData}
            margin={{ top: 20, right: 20, bottom: 20, left: 20 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />

            {/* Reference lines at center */}
            <ReferenceLine y={0} stroke="#6b7280" strokeWidth={1} />
            <ReferenceLine x={100} stroke="#6b7280" strokeWidth={1} strokeDasharray="5 5" />
            <ReferenceLine x={150} stroke="#6b7280" strokeWidth={1} strokeDasharray="5 5" />
            <ReferenceLine x={200} stroke="#6b7280" strokeWidth={1} strokeDasharray="5 5" />

            {/* Fairway reference area (approx -15 to +15 yards) */}
            <ReferenceArea
              x1={0}
              x2={chartMaxDistance}
              y1={-15}
              y2={15}
              fill="#dcfce7"
              fillOpacity={0.3}
              stroke="#16a34a"
              strokeWidth={1}
              strokeDasharray="2 2"
            />

            <XAxis
              type="number"
              dataKey="x"
              domain={[0, chartMaxDistance]}
              tickFormatter={(value) => `${value}yd`}
              label={{ value: 'Total Distance (yd)', position: 'insideBottom', offset: -10 }}
            />

            <YAxis
              type="number"
              dataKey="y"
              domain={[-chartMaxOffline, chartMaxOffline]}
              tickFormatter={(value) => `${value > 0 ? '+' : ''}${value}yd`}
              label={{ value: 'Offline (yd)', angle: -90, position: 'insideLeft' }}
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
                    stroke="#ffffff"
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
              <span className="text-gray-600">{group.displayName}</span>
            </div>
          ))}
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 border-2 border-green-500 bg-green-100 rounded"></div>
          <span className="text-gray-600">Fairway (±15yd)</span>
        </div>
      </div>
    </div>
  );
}
