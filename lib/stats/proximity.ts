// Proximity & Accuracy Statistics
// Refs: Blueprint §3 (Metrics Contract), Appendix D (Accuracy Algorithms)

export interface Shot {
  carryYd: number;
  offlineYd: number;
  pushPullDeg?: number | null;
  totalSpinRpm?: number | null;
}

export interface Target {
  targetYd: number;
  startShot: number;
  endShot: number;
}

export interface ProximityStats {
  radialError: number; // Mean radial error in yards
  depthBias: number; // Mean depth error (+ long, - short)
  lateralBias: number; // Mean lateral error (+ right, - left)
  precision: number; // Standard deviation of radial error
  shotCount: number;
}

export interface ShotWithError extends Shot {
  shotNumber: number;
  depthErr: number;
  latErr: number;
  radialErr: number;
  targetYd: number;
}

/**
 * Calculate proximity statistics for a session
 * Per Blueprint Appendix D.1-D.7
 */
export function calculateProximityStats(
  shots: Shot[],
  targets: Target[]
): {
  stats: ProximityStats;
  shotsWithErrors: ShotWithError[];
} {
  const shotsWithErrors: ShotWithError[] = [];

  // Map each shot to its target and calculate errors
  shots.forEach((shot, idx) => {
    const shotNumber = idx + 1;
    const target = targets.find(
      (t) => shotNumber >= t.startShot && shotNumber <= t.endShot
    );

    if (!target) {
      console.warn(`No target found for shot ${shotNumber}`);
      return;
    }

    // Depth error: carry - target (+ long, - short)
    const depthErr = shot.carryYd - target.targetYd;

    // Lateral error: offline (+R / -L)
    const latErr = shot.offlineYd;

    // Radial error: Euclidean distance
    const radialErr = Math.sqrt(depthErr ** 2 + latErr ** 2);

    shotsWithErrors.push({
      ...shot,
      shotNumber,
      depthErr,
      latErr,
      radialErr,
      targetYd: target.targetYd,
    });
  });

  if (shotsWithErrors.length === 0) {
    return {
      stats: {
        radialError: 0,
        depthBias: 0,
        lateralBias: 0,
        precision: 0,
        shotCount: 0,
      },
      shotsWithErrors: [],
    };
  }

  // Calculate bias (mean errors)
  const depthBias =
    shotsWithErrors.reduce((sum, s) => sum + s.depthErr, 0) /
    shotsWithErrors.length;
  const lateralBias =
    shotsWithErrors.reduce((sum, s) => sum + s.latErr, 0) /
    shotsWithErrors.length;
  const meanRadial =
    shotsWithErrors.reduce((sum, s) => sum + s.radialErr, 0) /
    shotsWithErrors.length;

  // Calculate precision (standard deviation of radial error)
  const variance =
    shotsWithErrors.reduce((sum, s) => sum + (s.radialErr - meanRadial) ** 2, 0) /
    shotsWithErrors.length;
  const precision = Math.sqrt(variance);

  return {
    stats: {
      radialError: meanRadial,
      depthBias,
      lateralBias,
      precision,
      shotCount: shotsWithErrors.length,
    },
    shotsWithErrors,
  };
}

/**
 * Calculate start-line variance from push/pull angles
 * Per Blueprint Appendix D.4
 */
export function calculateStartLineVariance(shots: Shot[]): {
  meanAbsPushPull: number;
  stdDevPushPull: number;
  shotCount: number;
} | null {
  const validShots = shots.filter((s) => s.pushPullDeg != null);

  if (validShots.length === 0) {
    return null;
  }

  const absPushPulls = validShots.map((s) => Math.abs(s.pushPullDeg!));
  const mean = absPushPulls.reduce((sum, v) => sum + v, 0) / absPushPulls.length;

  const variance =
    absPushPulls.reduce((sum, v) => sum + (v - mean) ** 2, 0) /
    absPushPulls.length;
  const stdDev = Math.sqrt(variance);

  return {
    meanAbsPushPull: mean,
    stdDevPushPull: stdDev,
    shotCount: validShots.length,
  };
}
