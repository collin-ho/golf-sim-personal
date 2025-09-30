/**
 * Outlier Detection
 * Refs: Blueprint Appendix F
 */

import qualityGatesRef from '@/schemas/json/quality-gates.json';
import { getClubCategory } from './quality-gates';

export interface OutlierFlag {
  metric: string;
  value: number;
  flag_reason: string;
  severity: 'warning' | 'error';
}

/**
 * Detect outliers in a shot based on Appendix F thresholds
 * Returns array of outlier flags (empty if no outliers)
 */
export function detectOutliers(shot: {
  club: string;
  spin_rpm?: number | null;
  smash?: number | null;
  launch_deg?: number | null;
  carry_yd?: number | null;
}): OutlierFlag[] {
  const flags: OutlierFlag[] = [];
  const clubCategory = getClubCategory(shot.club);
  const gates = (qualityGatesRef.gates as any)[clubCategory];

  if (!gates) {
    return flags;
  }

  // Check spin_rpm
  if (shot.spin_rpm !== null && shot.spin_rpm !== undefined && gates.spin_rpm) {
    if (gates.spin_rpm.flag_below && shot.spin_rpm < gates.spin_rpm.flag_below) {
      flags.push({
        metric: 'spin_rpm',
        value: shot.spin_rpm,
        flag_reason: `Very low spin (${shot.spin_rpm} rpm) - possible thin/fat contact`,
        severity: 'warning',
      });
    }
    if (gates.spin_rpm.flag_above && shot.spin_rpm > gates.spin_rpm.flag_above) {
      flags.push({
        metric: 'spin_rpm',
        value: shot.spin_rpm,
        flag_reason: `Very high spin (${shot.spin_rpm} rpm) - check contact`,
        severity: 'warning',
      });
    }
  }

  // Check smash factor
  if (shot.smash !== null && shot.smash !== undefined && gates.smash) {
    if (gates.smash.flag_below && shot.smash < gates.smash.flag_below) {
      flags.push({
        metric: 'smash',
        value: shot.smash,
        flag_reason: `Very low smash (${shot.smash.toFixed(2)}) - poor contact`,
        severity: 'warning',
      });
    }
    if (gates.smash.flag_above && shot.smash > gates.smash.flag_above) {
      flags.push({
        metric: 'smash',
        value: shot.smash,
        flag_reason: `Impossible smash (${shot.smash.toFixed(2)}) - possible data error`,
        severity: 'error',
      });
    }
  }

  // Check launch angle (outlier detection only)
  if (shot.launch_deg !== null && shot.launch_deg !== undefined && gates.launch_deg) {
    if (gates.launch_deg.flag_below && shot.launch_deg < gates.launch_deg.flag_below) {
      flags.push({
        metric: 'launch_deg',
        value: shot.launch_deg,
        flag_reason: `Very low launch (${shot.launch_deg.toFixed(1)}°) - possible skulled shot`,
        severity: 'warning',
      });
    }
    if (gates.launch_deg.flag_above && shot.launch_deg > gates.launch_deg.flag_above) {
      flags.push({
        metric: 'launch_deg',
        value: shot.launch_deg,
        flag_reason: `Very high launch (${shot.launch_deg.toFixed(1)}°) - possible chunked shot`,
        severity: 'warning',
      });
    }
  }

  return flags;
}

/**
 * Calculate outlier statistics for a session
 * Used for "hide outliers" toggle and session quality assessment
 */
export function calculateOutlierStats(radial_errors: number[]): {
  mean: number;
  std: number;
  threshold_3sigma: number;
  outlier_indices: number[];
} {
  const n = radial_errors.length;
  
  if (n === 0) {
    return { mean: 0, std: 0, threshold_3sigma: 0, outlier_indices: [] };
  }

  const mean = radial_errors.reduce((sum, val) => sum + val, 0) / n;
  const variance = radial_errors.reduce((sum, val) => sum + (val - mean) ** 2, 0) / n;
  const std = Math.sqrt(variance);
  const threshold_3sigma = mean + 3 * std;

  const outlier_indices: number[] = [];
  radial_errors.forEach((val, idx) => {
    if (val > threshold_3sigma) {
      outlier_indices.push(idx);
    }
  });

  return { mean, std, threshold_3sigma, outlier_indices };
}
