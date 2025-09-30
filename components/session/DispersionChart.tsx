// Dispersion Chart Component
// Scatter plot with proper SVG ring overlays per Appendix D.2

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
  Cell,
  Customized,
} from "recharts";
import type { ShotWithError } from "@/lib/stats/proximity";

interface DispersionChartProps {
  shots: ShotWithError[];
  targetLabel?: string;
}

/**
 * Calculate ring sizes with sqrt scaling per Appendix D.2
 * Base rings at 100 yd: [8 ft, 15 ft, 25 ft]
 */
function getRingSizes(targetYd: number): number[] {
  const baseFt = [8, 15, 25];
  const scale = Math.sqrt(targetYd / 100);
  return baseFt.map((ft) => {
    const scaled = ft * scale;
    return Math.max(6, Math.min(40, scaled));
  });
}

/**
 * Assign ring for color coding (0=outside, 1=ring3, 2=ring2, 3=ring1)
 */
function assignRing(radialErr: number, rings: number[]): number {
  const radialFt = radialErr * 3; // yd to ft
  if (radialFt <= rings[0]) return 3; // Ring 1
  if (radialFt <= rings[1]) return 2; // Ring 2
  if (radialFt <= rings[2]) return 1; // Ring 3
  return 0; // Outside
}

const RING_COLORS = ["#9ca3af", "#fbbf24", "#3b82f6", "#10b981"];

/**
 * Custom SVG layer for rings and green
 */
const RingsLayer = (props: any) => {
  const { xAxisMap, yAxisMap, rings, greenRadius, maxRadius } = props;
  
  if (!xAxisMap || !yAxisMap) return null;
  
  const xAxis = Object.values(xAxisMap)[0] as any;
  const yAxis = Object.values(yAxisMap)[0] as any;
  
  if (!xAxis || !yAxis || !xAxis.scale || !yAxis.scale) return null;

  // Get SVG coordinates for center (0,0) in data space
  const cx = xAxis.scale(0);
  const cy = yAxis.scale(0);
  
  // Calculate pixel radius: distance from center to a known point
  const ring1Yd = rings[0] / 3; // ft to yd
  const ring2Yd = rings[1] / 3;
  const ring3Yd = rings[2] / 3;
  
  const ring1Px = Math.abs(xAxis.scale(ring1Yd) - cx);
  const ring2Px = Math.abs(xAxis.scale(ring2Yd) - cx);
  const ring3Px = Math.abs(xAxis.scale(ring3Yd) - cx);
  const greenPx = Math.abs(xAxis.scale(greenRadius) - cx);

  return (
    <g className="rings-layer">
      {/* Scoring rings - bolder for visibility */}
      <circle
        cx={cx}
        cy={cy}
        r={ring1Px}
        fill="none"
        stroke="#10b981"
        strokeWidth="1.2"
        strokeDasharray="3,2"
        opacity="0.8"
      />
      <circle
        cx={cx}
        cy={cy}
        r={ring2Px}
        fill="none"
        stroke="#3b82f6"
        strokeWidth="1.2"
        strokeDasharray="3,2"
        opacity="0.8"
      />
      <circle
        cx={cx}
        cy={cy}
        r={ring3Px}
        fill="none"
        stroke="#fbbf24"
        strokeWidth="1.2"
        strokeDasharray="3,2"
        opacity="0.8"
      />
      
      {/* Flag at center */}
      <g>
        <circle cx={cx} cy={cy} r={3} fill="#dc2626" />
        <line x1={cx} y1={cy} x2={cx} y2={cy - 15} stroke="#dc2626" strokeWidth="1.5" />
        <path d={`M ${cx},${cy-15} L ${cx+10},${cy-12} L ${cx},${cy-9} Z`} fill="#dc2626" />
      </g>
    </g>
  );
};

export function DispersionChart({ shots, targetLabel = "All Shots" }: DispersionChartProps) {
  if (shots.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <p className="text-gray-500 text-center">No shot data available</p>
      </div>
    );
  }

  const targetYd = shots[0].targetYd;
  const rings = getRingSizes(targetYd);
  const ringsFt = rings.map((r) => r.toFixed(0));

  // Prepare chart data
  const chartData = shots.map((shot) => ({
    x: shot.latErr,
    y: shot.depthErr,
    shotNumber: shot.shotNumber,
    radialErr: shot.radialErr,
    carryYd: shot.carryYd,
    totalSpinRpm: shot.totalSpinRpm,
    ring: assignRing(shot.radialErr, rings),
  }));

  // Chart boundary = green boundary (no wasted space)
  const greenRadius = 12;
  const maxRadius = greenRadius; // Chart edges ARE the putting surface

  return (
    <div className="bg-gradient-to-b from-green-50 to-white rounded-lg shadow p-4 border border-green-200">
      <div className="flex items-center gap-2 mb-3">
        <div className="text-2xl">⛳</div>
        <div>
          <h2 className="text-lg font-bold text-gray-900">
            Dispersion Pattern
          </h2>
          <p className="text-xs text-gray-600">{targetLabel}</p>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap gap-3 text-xs bg-white p-2 rounded border border-gray-200">
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded-full bg-green-500 border border-green-700"></div>
          <span className="font-medium">Ring 1 ≤{ringsFt[0]} ft</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded-full bg-blue-500 border border-blue-700"></div>
          <span className="font-medium">Ring 2 ≤{ringsFt[1]} ft</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded-full bg-yellow-500 border border-yellow-700"></div>
          <span className="font-medium">Ring 3 ≤{ringsFt[2]} ft</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded-full bg-gray-400 border border-gray-600"></div>
          <span className="font-medium">Outside</span>
        </div>
        <div className="flex items-center gap-1.5 ml-auto border-l pl-3 border-gray-300">
          <div className="w-3 h-3 rounded-full bg-green-600 border border-green-800"></div>
          <span className="font-medium text-green-700">Green (12 yd)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-red-600">🚩</span>
          <span className="font-medium text-red-700">Flag/Target</span>
        </div>
      </div>

      <div className="bg-gradient-to-b from-green-100 to-green-50 p-3 rounded-lg border border-green-300">
        <ResponsiveContainer width="100%" height={350}>
          <ScatterChart
            margin={{ top: 20, right: 30, bottom: 40, left: 40 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#86efac" />
            <XAxis
              type="number"
              dataKey="x"
              name="Lateral"
              domain={[-maxRadius, maxRadius]}
              label={{ 
                value: "← Left (yd) | Right (yd) →", 
                position: "bottom",
                offset: 0,
                style: { fontWeight: 600, fill: "#047857" }
              }}
              tick={{ fill: "#047857", fontSize: 12 }}
              tickFormatter={(value) => value.toFixed(1)}
            />
            <YAxis
              type="number"
              dataKey="y"
              name="Depth"
              domain={[-maxRadius, maxRadius]}
              label={{ 
                value: "← Short (yd) | Long (yd) →", 
                angle: -90, 
                position: "left",
                style: { fontWeight: 600, fill: "#047857" }
              }}
              tick={{ fill: "#047857", fontSize: 12 }}
              tickFormatter={(value) => value.toFixed(1)}
            />
            <Tooltip
              cursor={{ strokeDasharray: "3 3" }}
              content={({ payload }) => {
                if (!payload || payload.length === 0) return null;
                const data = payload[0].payload;
                
                if (!data.shotNumber || !data.radialErr) return null;
                
                return (
                  <div className="bg-white p-3 border-2 border-green-500 rounded-lg shadow-lg text-xs">
                    <p className="font-bold text-green-700 mb-1">
                      Shot #{data.shotNumber}
                    </p>
                    <p>Carry: <strong>{data.carryYd.toFixed(1)} yd</strong></p>
                    <p>Lateral: <strong>{data.x > 0 ? '+' : ''}{data.x.toFixed(1)} yd {data.x > 0 ? 'R' : 'L'}</strong></p>
                    <p>Depth: <strong>{data.y > 0 ? '+' : ''}{data.y.toFixed(1)} yd {data.y > 0 ? 'long' : 'short'}</strong></p>
                    <p>Radial: <strong>{data.radialErr.toFixed(1)} yd</strong></p>
                    {data.totalSpinRpm && <p className="border-t border-gray-200 mt-1 pt-1">Spin: <strong>{Math.round(data.totalSpinRpm)} rpm</strong></p>}
                  </div>
                );
              }}
            />
            
            {/* Target crosshair - thin lines */}
            <ReferenceLine x={0} stroke="#991b1b" strokeWidth={0.5} strokeDasharray="2 2" opacity={0.3} />
            <ReferenceLine y={0} stroke="#991b1b" strokeWidth={0.5} strokeDasharray="2 2" opacity={0.3} />

            {/* Custom SVG layer for proper rings */}
            <Customized
              component={(props: any) => (
                <RingsLayer 
                  {...props}
                  rings={rings}
                  greenRadius={greenRadius}
                  maxRadius={maxRadius}
                />
              )}
            />

            {/* Scatter plot with color-coded shots */}
            <Scatter 
              data={chartData} 
              fill="#3b82f6"
              shape="circle"
            >
              {chartData.map((entry, index) => (
                <Cell 
                  key={`cell-${index}`} 
                  fill={RING_COLORS[entry.ring]}
                  stroke={entry.ring === 0 ? "#4b5563" : entry.ring === 1 ? "#ca8a04" : entry.ring === 2 ? "#1d4ed8" : "#15803d"}
                  strokeWidth={0.5}
                  r={3}
                />
              ))}
            </Scatter>
          </ScatterChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-3 text-xs text-gray-700 bg-green-50 p-2 rounded border-l-2 border-green-500">
        <p className="flex items-center gap-1">
          <span className="text-lg">🎯</span>
          <span>
            <strong>Target:</strong> {targetYd} yd. Ring sizes scaled using √ formula
          </span>
        </p>
      </div>
    </div>
  );
}