/**
 * Accuracy Metrics & Ring Scoring
 * Refs: Blueprint §3, Appendix D.1-D.2, ADR-003
 */

export interface ProximityResult {
  depth_err: number;      // carry_yd - target_yd (+ = long, - = short)
  lat_err: number;        // offline_yd (+ = right, - = left)
  radial_err: number;     // sqrt(depth² + lat²) in yards
  radial_err_ft: number;  // radial in feet for ring comparison
  ring_index: number;     // 0 (inside ring 1) to 3 (outside all rings)
  ring_points: number;    // Points earned (5, 3, 2, or 0)
}

/**
 * Calculate proximity errors relative to target
 */
export function calculateProximity(
  carry_yd: number,
  offline_yd: number,
  target_yd: number
): Omit<ProximityResult, 'ring_index' | 'ring_points'> {
  const depth_err = carry_yd - target_yd;
  const lat_err = offline_yd;
  const radial_err = Math.sqrt(depth_err ** 2 + lat_err ** 2);
  const radial_err_ft = radial_err * 3; // yards to feet

  return {
    depth_err,
    lat_err,
    radial_err,
    radial_err_ft,
  };
}

/**
 * Scale ring sizes by √distance
 * Refs: Blueprint Appendix D.2
 * 
 * @param base_ring_ft - Base ring size at 100 yards (e.g., 8, 15, 25)
 * @param target_yd - Target distance in yards
 * @returns Scaled ring size in feet, clamped to [6, 40]
 */
export function scaleRing(base_ring_ft: number, target_yd: number): number {
  const scaled = base_ring_ft * Math.sqrt(target_yd / 100);
  return Math.max(6, Math.min(40, scaled)); // Clamp to reasonable bounds
}

/**
 * Assign ring index based on radial error
 * 
 * @param radial_err_ft - Radial error in feet
 * @param rings_ft - Scaled ring radii in feet (ascending order, e.g., [8.8, 16.4, 27.4])
 * @returns Ring index (0 = inside ring 1, 1 = inside ring 2, 2 = inside ring 3, 3 = outside all)
 */
export function assignRing(radial_err_ft: number, rings_ft: number[]): number {
  for (let i = 0; i < rings_ft.length; i++) {
    if (radial_err_ft <= rings_ft[i]) {
      return i;
    }
  }
  return rings_ft.length; // Outside all rings
}

/**
 * Complete proximity scoring for a shot
 * 
 * @param carry_yd - Shot carry distance
 * @param offline_yd - Shot lateral error (+R/-L)
 * @param target_yd - Target distance
 * @param drill_rings_ft - Base ring sizes from drill definition [8, 15, 25]
 * @param drill_points - Point values from drill definition [5, 3, 2, 0]
 * @returns Complete proximity result with ring assignment and points
 */
export function scoreProximity(
  carry_yd: number,
  offline_yd: number,
  target_yd: number,
  drill_rings_ft: number[],
  drill_points: number[]
): ProximityResult {
  // Calculate errors
  const proximity = calculateProximity(carry_yd, offline_yd, target_yd);

  // Scale rings for this target distance
  const scaled_rings_ft = drill_rings_ft.map(ring => scaleRing(ring, target_yd));

  // Assign ring and points
  const ring_index = assignRing(proximity.radial_err_ft, scaled_rings_ft);
  const ring_points = drill_points[ring_index] || 0;

  return {
    ...proximity,
    ring_index,
    ring_points,
  };
}

/**
 * Calculate session-level bias and precision metrics
 * Refs: Blueprint Appendix D.7
 */
export interface SessionMetrics {
  bias: {
    depth_mean: number;
    lateral_mean: number;
  };
  precision: {
    radial_std: number;
    depth_std: number;
    lateral_std: number;
  };
  count: number;
}

export function calculateSessionMetrics(
  proximity_results: ProximityResult[]
): SessionMetrics {
  const n = proximity_results.length;
  
  if (n === 0) {
    return {
      bias: { depth_mean: 0, lateral_mean: 0 },
      precision: { radial_std: 0, depth_std: 0, lateral_std: 0 },
      count: 0,
    };
  }

  // Bias (means)
  const depth_mean = proximity_results.reduce((sum, r) => sum + r.depth_err, 0) / n;
  const lateral_mean = proximity_results.reduce((sum, r) => sum + r.lat_err, 0) / n;

  // Precision (standard deviations)
  const depth_std = Math.sqrt(
    proximity_results.reduce((sum, r) => sum + (r.depth_err - depth_mean) ** 2, 0) / n
  );
  const lateral_std = Math.sqrt(
    proximity_results.reduce((sum, r) => sum + (r.lat_err - lateral_mean) ** 2, 0) / n
  );
  const radial_std = Math.sqrt(
    proximity_results.reduce((sum, r) => sum + r.radial_err ** 2, 0) / n
  );

  return {
    bias: { depth_mean, lateral_mean },
    precision: { radial_std, depth_std, lateral_std },
    count: n,
  };
}
