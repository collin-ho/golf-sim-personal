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
      {/* Scoring rings */}
      <circle
        cx={cx}
        cy={cy}
        r={ring1Px}
        fill="none"
        stroke="#10b981"
        strokeWidth="1.2"
        strokeDasharray="3,2"
        opacity="0.6"
      />
      <circle
        cx={cx}
        cy={cy}
        r={ring2Px}
        fill="none"
        stroke="#3b82f6"
        strokeWidth="1.2"
        strokeDasharray="3,2"
        opacity="0.6"
      />
      <circle
        cx={cx}
        cy={cy}
        r={ring3Px}
        fill="none"
        stroke="#fbbf24"
        strokeWidth="1.2"
        strokeDasharray="3,2"
        opacity="0.6"
      />
      
      {/* Flag at center */}
      <g>
        <circle cx={cx} cy={cy} r={3} fill="#ef4444" />
        <line x1={cx} y1={cy} x2={cx} y2={cy - 15} stroke="#ef4444" strokeWidth="1.5" />
        <path d={`M ${cx},${cy-15} L ${cx+10},${cy-12} L ${cx},${cy-9} Z`} fill="#ef4444" />
      </g>
    </g>
  );
};

export function DispersionChart({ shots, targetLabel = "All Shots" }: DispersionChartProps) {
  if (shots.length === 0) {
    return (
      <div className="bg-neutral-900 rounded-lg border border-neutral-800 p-6 mb-6">
        <p className="text-neutral-400 text-center">No shot data available</p>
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
    <div className="bg-neutral-900 rounded-lg border border-neutral-800 p-4">
      <div className="mb-3">
        <h2 className="text-sm font-medium text-neutral-200">
          Dispersion Pattern
        </h2>
        <p className="text-xs text-neutral-400">{targetLabel}</p>
      </div>

      <div className="mb-3 flex flex-wrap gap-2 text-xs bg-neutral-800/50 p-2 rounded">
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded-full bg-emerald-500"></div>
          <span className="text-neutral-300">Ring 1 ≤{ringsFt[0]} ft</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded-full bg-blue-500"></div>
          <span className="text-neutral-300">Ring 2 ≤{ringsFt[1]} ft</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded-full bg-amber-500"></div>
          <span className="text-neutral-300">Ring 3 ≤{ringsFt[2]} ft</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded-full bg-gray-400"></div>
          <span className="text-neutral-300">Outside</span>
        </div>
      </div>

      <div className="bg-neutral-800/30 p-3 rounded-lg">
        <ResponsiveContainer width="100%" height={350}>
          <ScatterChart
            margin={{ top: 20, right: 30, bottom: 40, left: 40 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#475569" opacity={0.3} />
            <XAxis
              type="number"
              dataKey="x"
              name="Lateral"
              domain={[-maxRadius, maxRadius]}
              label={{ 
                value: "← Left (yd) | Right (yd) →", 
                position: "bottom",
                offset: 0,
                style: { fontWeight: 500, fill: "#cbd5e1", fontSize: 12 }
              }}
              tick={{ fill: "#94a3b8", fontSize: 11 }}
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
                style: { fontWeight: 500, fill: "#cbd5e1", fontSize: 12 }
              }}
              tick={{ fill: "#94a3b8", fontSize: 11 }}
              tickFormatter={(value) => value.toFixed(1)}
            />
            <Tooltip
              cursor={{ strokeDasharray: "3 3" }}
              content={({ payload }) => {
                if (!payload || payload.length === 0) return null;
                const data = payload[0].payload;
                
                if (!data.shotNumber || !data.radialErr) return null;
                
                return (
                  <div className="bg-neutral-900 p-3 border-2 border-blue-500 rounded-lg shadow-lg text-xs">
                    <p className="font-bold text-blue-400 mb-1">
                      Shot #{data.shotNumber}
                    </p>
                    <p className="text-neutral-300">Carry: <strong className="text-white">{data.carryYd.toFixed(1)} yd</strong></p>
                    <p className="text-neutral-300">Lateral: <strong className="text-white">{data.x > 0 ? '+' : ''}{data.x.toFixed(1)} yd {data.x > 0 ? 'R' : 'L'}</strong></p>
                    <p className="text-neutral-300">Depth: <strong className="text-white">{data.y > 0 ? '+' : ''}{data.y.toFixed(1)} yd {data.y > 0 ? 'long' : 'short'}</strong></p>
                    <p className="text-neutral-300">Radial: <strong className="text-white">{data.radialErr.toFixed(1)} yd</strong></p>
                    {data.totalSpinRpm && <p className="border-t border-neutral-700 mt-1 pt-1 text-neutral-300">Spin: <strong className="text-white">{Math.round(data.totalSpinRpm)} rpm</strong></p>}
                  </div>
                );
              }}
            />
            
            {/* Target crosshair */}
            <ReferenceLine x={0} stroke="#ef4444" strokeWidth={0.5} strokeDasharray="2 2" opacity={0.4} />
            <ReferenceLine y={0} stroke="#ef4444" strokeWidth={0.5} strokeDasharray="2 2" opacity={0.4} />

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
                  stroke={entry.ring === 0 ? "#6b7280" : entry.ring === 1 ? "#f59e0b" : entry.ring === 2 ? "#3b82f6" : "#10b981"}
                  strokeWidth={0.5}
                  r={3}
                />
              ))}
            </Scatter>
          </ScatterChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-3 text-xs text-neutral-400 bg-neutral-800/30 p-2 rounded">
        <p>
          <strong className="text-neutral-300">Target:</strong> {targetYd} yd. Ring sizes scaled using √ formula
        </p>
      </div>
    </div>
  );
}
