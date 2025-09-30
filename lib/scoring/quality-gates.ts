/**
 * Quality Gate Evaluation
 * Refs: Blueprint Appendix F, ADR-003
 */

import qualityGatesRef from '@/schemas/json/quality-gates.json';

export interface QualityGateResult {
  metric: string;
  value: number | null;
  in_range: boolean;
  bonus_earned: number; // 0 to weight value
  range_used: { min: number; max: number } | null;
  level: string; // "tour_benchmark" | "scratch_range" | "acceptable_range"
}

export interface QualityGateConfig {
  level: 'tour_benchmark' | 'scratch_range' | 'acceptable_range';
  weight: number;
  club_category: string;
  custom_range?: { min: number; max: number };
}

/**
 * Map club name to category
 * Uses quality-gates.json club_category_mapping
 */
export function getClubCategory(club: string): string {
  const mapping = qualityGatesRef.club_category_mapping as Record<string, string>;
  return mapping[club] || 'unknown';
}

/**
 * Evaluate a single quality gate for a shot
 */
export function evaluateQualityGate(
  metric: string,
  value: number | null | undefined,
  gateConfig: QualityGateConfig
): QualityGateResult {
  const result: QualityGateResult = {
    metric,
    value: value ?? null,
    in_range: false,
    bonus_earned: 0,
    range_used: null,
    level: gateConfig.level,
  };

  // If value is missing/null, skip gate (no penalty)
  if (value === null || value === undefined) {
    return result;
  }

  // Use custom range if provided, otherwise lookup from reference
  let range: { min: number; max: number } | null = null;

  if (gateConfig.custom_range) {
    range = gateConfig.custom_range;
  } else {
    // Lookup from quality-gates.json
    const gates = qualityGatesRef.gates as any;
    const categoryGates = gates[gateConfig.club_category];
    
    if (categoryGates && categoryGates[metric]) {
      const metricGate = categoryGates[metric];
      
      // Skip if this is outlier-only (not a scoring gate)
      if (metricGate.outlier_only) {
        return result;
      }

      range = metricGate[gateConfig.level] || null;
    }
  }

  if (!range) {
    return result;
  }

  result.range_used = range;

  // Check if value is in range
  result.in_range = value >= range.min && value <= range.max;
  
  // Award bonus if in range
  if (result.in_range) {
    result.bonus_earned = gateConfig.weight;
  }

  return result;
}

/**
 * Evaluate all quality gates for a shot
 */
export function evaluateAllQualityGates(
  shot: {
    club: string;
    spin_rpm?: number | null;
    smash?: number | null;
    launch_deg?: number | null;
    peak_height_yd?: number | null;
    carry_yd: number;
  },
  drillQualityGates: Record<string, QualityGateConfig> | null | undefined
): {
  gates: QualityGateResult[];
  total_bonus: number;
} {
  const gates: QualityGateResult[] = [];
  let total_bonus = 0;

  if (!drillQualityGates) {
    return { gates, total_bonus };
  }

  const clubCategory = getClubCategory(shot.club);

  for (const [metric, config] of Object.entries(drillQualityGates)) {
    let value: number | null | undefined;

    // Map metric name to shot field
    switch (metric) {
      case 'spin_rpm':
        value = shot.spin_rpm;
        break;
      case 'smash':
        value = shot.smash;
        break;
      case 'launch_deg':
        value = shot.launch_deg;
        break;
      case 'height_ratio':
        value = shot.peak_height_yd && shot.carry_yd > 0
          ? shot.peak_height_yd / shot.carry_yd
          : null;
        break;
      default:
        value = null;
    }

    const gateResult = evaluateQualityGate(metric, value, {
      ...config,
      club_category: config.club_category || clubCategory,
    });

    gates.push(gateResult);
    total_bonus += gateResult.bonus_earned;
  }

  return { gates, total_bonus };
}
