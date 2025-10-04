/**
 * Scoring Engine - Main Orchestrator
 * Refs: Blueprint §2, Appendix D, ADR-003
 */

import { scoreProximity, scoreGate, calculateSessionMetrics } from './accuracy';
import { evaluateAllQualityGates } from './quality-gates';
import { detectOutliers } from './outliers';
import type { DrillRules } from '@/schemas/zod/drill';

export interface ShotInput {
  shot_number: number;
  club: string;
  carry_yd: number;
  offline_yd: number;
  total_spin_rpm?: number | null;
  smash?: number | null;
  launch_deg?: number | null;
  peak_height_yd?: number | null;
}

export interface TargetInput {
  start_shot: number;
  end_shot: number;
  target_yd: number;
}

export interface ShotScore {
  shot_number: number;
  target_yd: number;
  proximity: {
    depth_err: number;
    lat_err: number;
    radial_err: number;
    radial_err_ft: number;
  };
  ring_index?: number;
  ring_points?: number;
  gate_result?: {
    in_gate: boolean;
    sufficient_power: boolean;
    precision_bonus: boolean;
    gate_points: number;
  };
  quality_gates: Array<{
    metric: string;
    value: number | null;
    in_range: boolean;
    bonus_earned: number;
  }>;
  total_bonus: number;
  final_score: number; // base_points * (1 + total_bonus) * precision_bonus
  outlier_flags: Array<{
    metric: string;
    value: number;
    flag_reason: string;
  }>;
}

export interface SessionScore {
  session_id: string;
  drill_id: string | null;
  per_shot_scores: ShotScore[];
  summary: {
    total_points: number;
    max_possible: number;
    normalized_score: number; // 0-100
    shots_scored: number;
    bias: { depth_mean: number; lateral_mean: number };
    precision: { radial_std: number };
    outlier_count: number;
  };
}

/**
 * Find target for a shot based on shot number
 */
function findTargetForShot(shot_number: number, targets: TargetInput[]): TargetInput | null {
  return targets.find(t => shot_number >= t.start_shot && shot_number <= t.end_shot) || null;
}

/**
 * Score a complete session
 * Main entry point for scoring engine
 */
export function scoreSession(
  session_id: string,
  shots: ShotInput[],
  targets: TargetInput[],
  drillRules: DrillRules
): SessionScore {
  const per_shot_scores: ShotScore[] = [];
  const proximity_results = [];

  // Score each shot
  for (const shot of shots) {
    // Find target for this shot
    const target = findTargetForShot(shot.shot_number, targets);
    
    if (!target) {
      console.warn(`⚠️  No target found for shot ${shot.shot_number} - skipping`);
      continue;
    }

    // Calculate proximity and score based on drill type
    let base_points: number;
    let proximity_result;

    if (!drillRules.scoring) {
      // DRILL-000: No scoring, just proximity metrics
      const proximityResult = scoreProximity(
        shot.carry_yd,
        shot.offline_yd,
        target.target_yd,
        [8, 15, 25], // Default rings for metrics
        [5, 3, 2, 0]  // Default points (not used for scoring)
      );

      base_points = 0; // No scoring for free practice
      proximity_result = proximityResult;
      proximity_results.push(proximityResult);
    } else if ('type' in drillRules.scoring && drillRules.scoring.type === 'gate_based') {
      // Gate-based scoring for driver accuracy
      const gateResult = scoreGate(
        shot.carry_yd,
        shot.offline_yd,
        target.target_yd,
        drillRules.scoring.gate_width_yd,
        drillRules.scoring.min_carry_yd,
        drillRules.scoring.base_points,
        drillRules.scoring.insufficient_power_points,
        drillRules.scoring.outside_gate_points,
        drillRules.scoring.precision_bonus_multiplier,
        drillRules.scoring.precision_window_yd
      );

      base_points = gateResult.final_points;
      proximity_result = {
        depth_err: gateResult.depth_err,
        lat_err: gateResult.lat_err,
        radial_err: Math.sqrt(gateResult.depth_err ** 2 + gateResult.lat_err ** 2),
        radial_err_ft: Math.sqrt(gateResult.depth_err ** 2 + gateResult.lat_err ** 2) * 3,
      };

      proximity_results.push({
        ...proximity_result,
        ring_index: 0, // Not applicable for gate scoring
        ring_points: gateResult.final_points,
      });
    } else {
      // Traditional ring-based scoring
      // TypeScript needs explicit check that this is ring-based variant
      if (!('rings_ft' in drillRules.scoring)) {
        throw new Error('Invalid drill scoring configuration: expected ring-based scoring');
      }
      
      const proximityResult = scoreProximity(
        shot.carry_yd,
        shot.offline_yd,
        target.target_yd,
        drillRules.scoring.rings_ft,
        drillRules.scoring.points
      );

      base_points = proximityResult.ring_points;
      proximity_result = proximityResult;
      proximity_results.push(proximityResult);
    }

    // Evaluate quality gates (skip for DRILL-000)
    const qualityResult = drillRules.quality_gates ? evaluateAllQualityGates(
      {
        club: shot.club,
        spin_rpm: shot.total_spin_rpm,
        smash: shot.smash,
        launch_deg: shot.launch_deg,
        peak_height_yd: shot.peak_height_yd,
        carry_yd: shot.carry_yd,
      },
      drillRules.quality_gates as any
    ) : { total_bonus: 0, gates: [] };

    // Detect outliers
    const outliers = detectOutliers({
      club: shot.club,
      spin_rpm: shot.total_spin_rpm,
      smash: shot.smash,
      launch_deg: shot.launch_deg,
      carry_yd: shot.carry_yd,
    });

    // Calculate final shot score
    const final_score = base_points * (1 + qualityResult.total_bonus);

    // Build shot score based on scoring type
    const shotScore: ShotScore = {
      shot_number: shot.shot_number,
      target_yd: target.target_yd,
      proximity: {
        depth_err: proximity_result.depth_err,
        lat_err: proximity_result.lat_err,
        radial_err: proximity_result.radial_err,
        radial_err_ft: proximity_result.radial_err_ft,
      },
      quality_gates: qualityResult.gates.map(g => ({
        metric: g.metric,
        value: g.value,
        in_range: g.in_range,
        bonus_earned: g.bonus_earned,
      })),
      total_bonus: qualityResult.total_bonus,
      final_score,
      outlier_flags: outliers.map(f => ({
        metric: f.metric,
        value: f.value,
        flag_reason: f.flag_reason,
      })),
    };

    // Add scoring-specific fields
    if (drillRules.scoring && 'type' in drillRules.scoring && drillRules.scoring.type === 'gate_based') {
      const gateResult = scoreGate(
        shot.carry_yd,
        shot.offline_yd,
        target.target_yd,
        drillRules.scoring.gate_width_yd,
        drillRules.scoring.min_carry_yd,
        drillRules.scoring.base_points,
        drillRules.scoring.insufficient_power_points,
        drillRules.scoring.outside_gate_points,
        drillRules.scoring.precision_bonus_multiplier,
        drillRules.scoring.precision_window_yd
      );

      shotScore.gate_result = {
        in_gate: gateResult.in_gate,
        sufficient_power: gateResult.sufficient_power,
        precision_bonus: gateResult.precision_bonus,
        gate_points: gateResult.gate_points,
      };
    } else {
      shotScore.ring_index = proximity_result.ring_index;
      shotScore.ring_points = proximity_result.ring_points;
    }

    per_shot_scores.push(shotScore);
  }

  // Calculate session metrics
  const total_points = per_shot_scores.reduce((sum, s) => sum + s.final_score, 0);

  // Max possible calculation based on scoring type
  const max_bonus = Object.values(drillRules.quality_gates || {}).reduce(
    (sum: number, gate: any) => sum + (gate.weight || 0),
    0
  );

  let max_base_points: number;
  let max_possible: number;
  let normalized_score: number;

  if (!drillRules.scoring) {
    // DRILL-000: No scoring system
    max_base_points = 0;
    max_possible = 0;
    normalized_score = 0;
  } else if ('type' in drillRules.scoring && drillRules.scoring.type === 'gate_based') {
    // Gate-based: all shots can get base_points * lateral_bonus * precision_bonus_multiplier
    // Max lateral bonus is 33% (1.33), perfect center split
    const max_lateral_bonus = 1.33;
    max_base_points = drillRules.scoring.base_points * max_lateral_bonus * drillRules.scoring.precision_bonus_multiplier;
    max_possible = per_shot_scores.length * max_base_points * (1 + max_bonus);
    normalized_score = max_possible > 0 ? (total_points / max_possible) * 100 : 0;
  } else {
    // Ring-based: best possible is 5 points
    max_base_points = 5;
    max_possible = per_shot_scores.length * max_base_points * (1 + max_bonus);
    normalized_score = max_possible > 0 ? (total_points / max_possible) * 100 : 0;
  }

  const session_metrics = calculateSessionMetrics(proximity_results);
  const outlier_count = per_shot_scores.filter(s => s.outlier_flags.length > 0).length;

  return {
    session_id,
    drill_id: drillRules.id,
    per_shot_scores,
    summary: {
      total_points,
      max_possible,
      normalized_score: Math.round(normalized_score * 10) / 10, // Round to 1 decimal
      shots_scored: per_shot_scores.length,
      bias: {
        depth_mean: Math.round(session_metrics.bias.depth_mean * 10) / 10,
        lateral_mean: Math.round(session_metrics.bias.lateral_mean * 10) / 10,
      },
      precision: {
        radial_std: Math.round(session_metrics.precision.radial_std * 10) / 10,
      },
      outlier_count,
    },
  };
}
